"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useHousehold } from "@/hooks/useHousehold";
import { createClient } from "@/lib/supabase/client";

// 家を作る画面。参加を申請中の人には、許可待ちの画面を出す。
export function SetupForm() {
  const router = useRouter();
  const { state, reload } = useHousehold();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 「確認する」を押したあと、まだ許可されていないときのお知らせ
  const [notice, setNotice] = useState<string | null>(null);

  // すでに家に入っている人（許可された人も）はトップへ
  useEffect(() => {
    if (state.status === "ready") router.replace("/");
  }, [state.status, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    setError(null);
    const { error } = await createClient().rpc("create_household", { p_name: trimmed });
    if (error) {
      setError(error.message || "家を作れませんでした。もう一度お試しください。");
      setSaving(false);
      return;
    }
    router.replace("/");
  }

  // 許可されたか確認する（許可されていれば上の useEffect でトップへ移る）
  async function handleCheck() {
    setChecking(true);
    setNotice(null);
    const next = await reload();
    setChecking(false);
    if (next.status === "pending") {
      setNotice("まだ許可されていません。家を作った人に、設定画面で許可してもらってください。");
    } else if (next.status === "none") {
      setNotice("参加の申請は断られました。家族の家に入るときは、もう一度招待リンクを開いてください。");
    }
  }

  async function handleCancel() {
    setChecking(true);
    setNotice(null);
    const { error } = await createClient().rpc("cancel_join_request");
    if (error) setError("取り消せませんでした。もう一度お試しください。");
    await reload();
    setChecking(false);
  }

  if (state.status === "error") {
    return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{state.message}</p>;
  }

  // 参加を申請中（許可待ち）
  if (state.status === "pending") {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2 text-center">
          <p className="text-sm text-zinc-600">参加を申請しました</p>
          <h1 className="text-2xl font-bold">{state.householdName}</h1>
          <p className="text-sm leading-6 text-zinc-600">
            家を作った人が許可すると、この家の食材リストが使えるようになります。
            許可されたら、下の「確認する」を押してください。
          </p>
        </div>

        {notice && <p className="rounded-lg bg-zinc-100 px-4 py-3 text-sm text-zinc-700">{notice}</p>}
        {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <button
          type="button"
          onClick={handleCheck}
          disabled={checking}
          className="h-12 rounded-full bg-emerald-600 text-base font-medium text-white active:bg-emerald-700 disabled:opacity-50"
        >
          {checking ? "確認しています…" : "許可されたか確認する"}
        </button>
        <button
          type="button"
          onClick={handleCancel}
          disabled={checking}
          className="h-11 text-sm text-zinc-600 underline disabled:opacity-50"
        >
          申請を取り消す
        </button>
      </div>
    );
  }

  if (state.status !== "none") {
    return <p className="text-center text-sm text-zinc-500">読み込み中…</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">家を作りましょう</h1>
        <p className="text-sm leading-6 text-zinc-600">
          家の名前を決めると、食材のリストが使えるようになります。
          作ったあと、招待リンクで家族を招けます。
        </p>
        <p className="text-sm leading-6 text-zinc-600">
          家族の家に入りたいときは、ここでは作らずに、家族から届いた招待リンクを開いてください。
        </p>
        {notice && <p className="rounded-lg bg-zinc-100 px-4 py-3 text-sm text-zinc-700">{notice}</p>}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">家の名前</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例：山田家"
            maxLength={30}
            required
            className="h-12 rounded-lg border border-zinc-300 px-4 text-base outline-none focus:border-emerald-600"
          />
        </label>

        {error && (
          <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        )}

        <button
          type="submit"
          disabled={saving || !name.trim()}
          className="h-12 rounded-full bg-emerald-600 text-base font-medium text-white active:bg-emerald-700 disabled:opacity-50"
        >
          {saving ? "作成しています…" : "作成する"}
        </button>
      </form>
    </div>
  );
}
