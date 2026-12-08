"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className="h-12 w-full rounded-full border border-zinc-300 text-base active:bg-zinc-100 disabled:opacity-60"
    >
      {loading ? "ログアウトしています…" : "ログアウト"}
    </button>
  );
}
