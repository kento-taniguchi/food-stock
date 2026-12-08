"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Household, JoinRequest, Member } from "@/lib/types";

type State =
  | { status: "loading" }
  | { status: "none"; userId: string } // まだ家に入っていない
  | { status: "pending"; userId: string; householdName: string } // 参加を申請中（許可待ち）
  | {
      status: "ready";
      userId: string;
      household: Household;
      members: Member[];
      requests: JoinRequest[]; // 自分の家への参加の申請（作成者のときだけ。それ以外は空）
    }
  | { status: "error"; message: string };

type MemberRow = {
  user_id: string;
  joined_at: string;
  profiles: { display_name: string; avatar_url: string | null } | null;
};

async function fetchHousehold(): Promise<State> {
  const supabase = createClient();

  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return { status: "error", message: "ログインしてください" };

  // RLS により、自分の家だけが返ってくる
  const { data, error } = await supabase
    .from("households")
    .select("id, name, owner_id, invite_token")
    .maybeSingle();
  if (error) return { status: "error", message: "家の情報を読み込めませんでした" };

  if (!data) {
    // 家に入っていない → 参加を申請中かどうかを調べる
    const { data: requested, error: requestError } = await supabase.rpc("get_my_join_request");
    if (requestError) return { status: "error", message: "家の情報を読み込めませんでした" };
    if (requested) return { status: "pending", userId, householdName: requested as string };
    return { status: "none", userId };
  }
  const household = data as Household;

  const { data: rows, error: membersError } = await supabase
    .from("household_members")
    .select("user_id, joined_at, profiles(display_name, avatar_url)")
    .order("joined_at");
  if (membersError) return { status: "error", message: "メンバーを読み込めませんでした" };

  const members: Member[] = ((rows ?? []) as unknown as MemberRow[]).map((r) => ({
    user_id: r.user_id,
    joined_at: r.joined_at,
    display_name: r.profiles?.display_name ?? "",
    avatar_url: r.profiles?.avatar_url ?? null,
  }));

  // 作成者だけ、参加の申請を読む
  let requests: JoinRequest[] = [];
  if (household.owner_id === userId) {
    const { data: reqRows, error: reqError } = await supabase.rpc("list_join_requests");
    if (reqError) return { status: "error", message: "参加の申請を読み込めませんでした" };
    requests = (reqRows ?? []) as JoinRequest[];
  }

  return { status: "ready", userId, household, members, requests };
}

// 自分の家とメンバーを読み込む
export function useHousehold() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let active = true;
    fetchHousehold().then((s) => {
      if (active) setState(s);
    });
    return () => {
      active = false;
    };
  }, []);

  // 読み直して、新しい状態を返す
  const reload = useCallback(async () => {
    const next = await fetchHousehold();
    setState(next);
    return next;
  }, []);

  return { state, reload };
}

// 家に入っている前提の画面用。まだ家に入っていない人・申請中の人は「家を作る画面」へ移動させる。
export function useRequiredHousehold() {
  const router = useRouter();
  const result = useHousehold();
  const { status } = result.state;

  useEffect(() => {
    if (status === "none" || status === "pending") router.replace("/setup");
  }, [status, router]);

  return result;
}
