"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { nextStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import type { Item, ItemInput } from "@/lib/types";

const COLUMNS = "id, household_id, name, location, status, amount, updated_by, updated_at, created_at";

type Result = { error?: string };

// 画面上で先に反映するときの変更。データベースのトリガーと同じ決まり（「ない」なら量メモを消す）に合わせる。
function applyLocal(item: Item, changes: Partial<Item>, userId: string): Item {
  const next = { ...item, ...changes, updated_by: userId, updated_at: new Date().toISOString() };
  if (next.status === "out") next.amount = null;
  return next;
}

function toRow(input: ItemInput) {
  return {
    name: input.name.trim(),
    location: input.location,
    status: input.status,
    amount: input.status === "out" ? null : input.amount.trim() || null,
  };
}

// 一覧に1件を入れる（同じ ID があれば置き換え、なければ足す）
function upsert(list: Item[], item: Item): Item[] {
  return list.some((i) => i.id === item.id)
    ? list.map((i) => (i.id === item.id ? item : i))
    : [...list, item];
}

// 自動反映の通知で1件を入れる。通知が遅れて届き、手元の方が新しいときは使わない。
function upsertIfNewer(list: Item[], item: Item): Item[] {
  const current = list.find((i) => i.id === item.id);
  if (current && Date.parse(current.updated_at) > Date.parse(item.updated_at)) return list;
  return upsert(list, item);
}

// 自分の家の食材を読み込み、追加・編集・削除・状態切替を行う。
// 家族の変更は Supabase Realtime で受け取り、画面を開き直さなくても反映する（F-10）。
export function useItems(householdId: string | null, userId: string | null) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // 食材ごとに「何回目の変更か」を数え、古い返事で上書きしないようにする
  const requestSeq = useRef(new Map<string, number>());
  // 食材ごとに「自分が保存中の件数」を数える。保存中は届いた通知で画面を上書きしない（ちらつき防止）
  const pending = useRef(new Map<string, number>());

  const isPending = useCallback((id: string) => (pending.current.get(id) ?? 0) > 0, []);
  const begin = useCallback((id: string) => {
    pending.current.set(id, (pending.current.get(id) ?? 0) + 1);
  }, []);
  const end = useCallback((id: string) => {
    const n = (pending.current.get(id) ?? 0) - 1;
    if (n > 0) pending.current.set(id, n);
    else pending.current.delete(id);
  }, []);

  useEffect(() => {
    if (!householdId) return;
    const supabase = createClient();
    let active = true;
    let loadSeq = 0;

    // 一覧をまとめて読み込む。自分が保存中の食材は、手元の表示をそのまま残す。
    const load = async () => {
      const seq = ++loadSeq;
      const { data, error } = await supabase
        .from("items")
        .select(COLUMNS)
        .eq("household_id", householdId);
      if (!active || seq !== loadSeq) return;
      if (error) {
        setError("食材を読み込めませんでした");
      } else {
        const rows = (data ?? []) as Item[];
        setItems((prev) =>
          rows.flatMap((row) => {
            if (!isPending(row.id)) return [row];
            const local = prev.find((i) => i.id === row.id);
            return local ? [local] : [];
          }),
        );
      }
      setLoading(false);
    };

    load();

    // 家族の変更を受け取る。追加・変更は自分の家の分だけに絞る。
    // 削除は Supabase の仕様で絞り込みが効かず ID だけ届くので、手元にあれば消す。
    const channel = supabase
      .channel(`items:${householdId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "items", filter: `household_id=eq.${householdId}` },
        (payload) => {
          const row = payload.new as Item;
          if (!isPending(row.id)) setItems((prev) => upsertIfNewer(prev, row));
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "items", filter: `household_id=eq.${householdId}` },
        (payload) => {
          const row = payload.new as Item;
          if (!isPending(row.id)) setItems((prev) => upsertIfNewer(prev, row));
        },
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "items" }, (payload) => {
        const id = (payload.old as Partial<Item>).id;
        if (id && !isPending(id)) setItems((prev) => prev.filter((i) => i.id !== id));
      })
      .subscribe((status) => {
        // つながった（つながり直した）ときは、切れていた間の変更を取りこぼさないよう読み直す
        if (status === "SUBSCRIBED") load();
      });

    // 画面を離れたら購読を解除する
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [householdId, isPending]);

  const replace = useCallback((item: Item) => {
    setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
  }, []);

  // 次の変更番号を発行する／その番号が最新か調べる
  const nextSeq = useCallback((id: string) => {
    const seq = (requestSeq.current.get(id) ?? 0) + 1;
    requestSeq.current.set(id, seq);
    return seq;
  }, []);
  const isLatest = useCallback(
    (id: string, seq: number) => requestSeq.current.get(id) === seq,
    [],
  );

  // 状態を指定して変える（先に画面を変え、失敗したら戻す）。買い物モードで「ある」に戻すときにも使う。
  // 保存できたら true、失敗したら false を返す。
  const setStatus = useCallback(
    async (item: Item, status: Item["status"]): Promise<boolean> => {
      if (!userId) return false;
      if (item.status === status) return true;
      const seq = nextSeq(item.id);
      begin(item.id);
      replace(applyLocal(item, { status }, userId));

      const { data, error } = await createClient()
        .from("items")
        .update({ status })
        .eq("id", item.id)
        .select(COLUMNS)
        .single();
      end(item.id);
      if (error) {
        if (isLatest(item.id, seq)) {
          replace(item);
          setError("更新できませんでした。通信状態を確かめて、もう一度お試しください。");
        }
        return false;
      }
      if (isLatest(item.id, seq)) replace(data as Item);
      return true;
    },
    [userId, replace, nextSeq, isLatest, begin, end],
  );

  // 状態をワンタップで切り替える（ある → 少ない → ない → ある）
  const cycleStatus = useCallback(
    (item: Item) => setStatus(item, nextStatus(item.status)),
    [setStatus],
  );

  const addItem = useCallback(
    async (input: ItemInput): Promise<Result> => {
      if (!householdId) return { error: "家が見つかりません" };
      const { data, error } = await createClient()
        .from("items")
        .insert({ household_id: householdId, ...toRow(input) })
        .select(COLUMNS)
        .single();
      if (error) return { error: "追加できませんでした。もう一度お試しください。" };
      // 自動反映の通知が先に届いていても二重にならないよう、置き換えまたは追加にする
      setItems((prev) => upsert(prev, data as Item));
      return {};
    },
    [householdId],
  );

  const updateItem = useCallback(
    async (id: string, input: ItemInput): Promise<Result> => {
      const seq = nextSeq(id);
      begin(id);
      const { data, error } = await createClient()
        .from("items")
        .update(toRow(input))
        .eq("id", id)
        .select(COLUMNS)
        .single();
      end(id);
      if (error) return { error: "保存できませんでした。もう一度お試しください。" };
      if (isLatest(id, seq)) replace(data as Item);
      return {};
    },
    [replace, nextSeq, isLatest, begin, end],
  );

  const deleteItem = useCallback(
    async (item: Item): Promise<Result> => {
      nextSeq(item.id);
      begin(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      const { error } = await createClient().from("items").delete().eq("id", item.id);
      end(item.id);
      if (error) {
        setItems((prev) => upsert(prev, item));
        return { error: "削除できませんでした。もう一度お試しください。" };
      }
      return {};
    },
    [nextSeq, begin, end],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    items,
    loading: householdId ? loading : true,
    error,
    clearError,
    cycleStatus,
    setStatus,
    addItem,
    updateItem,
    deleteItem,
  };
}
