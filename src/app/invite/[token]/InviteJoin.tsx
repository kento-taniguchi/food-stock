"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type View =
  | { status: "loading" }
  | { status: "invalid" } // リンクが正しくない
  | { status: "ready"; householdName: string };

export function InviteJoin() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [view, setView] = useState<View>({ status: "loading" });
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isValidToken = UUID_PATTERN.test(token);

  // 招待された家の名前を調べる
  useEffect(() => {
    if (!isValidToken) return;
    createClient()
      .rpc("get_invite", { p_token: token })
      .then(({ data, error }) => {
        if (error || !data) setView({ status: "invalid" });
        else setView({ status: "ready", householdName: data as string });
      });
  }, [token, isValidToken]);

  async function handleJoin() {
    setJoining(true);
    setError(null);
    const { data, error } = await createClient().rpc("request_join", { p_token: token });
    if (error) {
      setError(error.message || "申請できませんでした。もう一度お試しください。");
      setJoining(false);
      return;
    }
    // すでにこの家のメンバーなら一覧へ。申請したら許可待ちの画面へ
    router.replace(data === "member" ? "/" : "/setup");
  }

  if (!isValidToken || view.status === "invalid") {
    return (
      <div className="flex flex-col gap-4 text-center">
        <h1 className="text-xl font-bold">招待リンクが正しくありません</h1>
        <p className="text-sm text-zinc-600">
          リンクが途中で切れていないか、送った人に確認してください。
        </p>
        <Link href="/" className="text-sm text-emerald-700 underline">
          トップへ
        </Link>
      </div>
    );
  }

  if (view.status === "loading") {
    return <p className="text-center text-sm text-zinc-500">読み込み中…</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 text-center">
        <p className="text-sm text-zinc-600">招待されています</p>
        <h1 className="text-2xl font-bold">{view.householdName}</h1>
        <p className="text-sm leading-6 text-zinc-600">
          参加を申請して、家を作った人が許可すると、この家の食材リストを家族と一緒に使えます。
        </p>
      </div>

      {error && (
        <div className="flex flex-col gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          <p>{error}</p>
          <Link href="/" className="underline">
            トップへ
          </Link>
        </div>
      )}

      <button
        type="button"
        onClick={handleJoin}
        disabled={joining}
        className="h-12 rounded-full bg-emerald-600 text-base font-medium text-white active:bg-emerald-700 disabled:opacity-50"
      >
        {joining ? "申請しています…" : "参加を申請する"}
      </button>
    </div>
  );
}
