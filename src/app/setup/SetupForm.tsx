"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useHousehold } from "@/hooks/useHousehold";
import { createClient } from "@/lib/supabase/client";

export function SetupForm() {
  const router = useRouter();
  const { state } = useHousehold();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // すでに家に入っている人はトップへ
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

  if (state.status === "error") {
    return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{state.message}</p>;
  }
  if (state.status !== "none") {
    return <p className="text-center text-sm text-zinc-500">読み込み中…</p>;
  }

  return (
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
  );
}
