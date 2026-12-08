"use client";

import { useState } from "react";

// 招待リンクを表示して、ボタンでコピーできるようにする
export function InviteLinkCopy({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/invite/${token}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // コピーできない環境では、表示されたリンクを長押しで選んでもらう
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="break-all rounded-lg bg-zinc-100 px-3 py-2 text-xs text-zinc-600 select-all">
        {url}
      </p>
      <button
        type="button"
        onClick={handleCopy}
        className="h-12 rounded-full bg-emerald-600 text-base font-medium text-white active:bg-emerald-700"
      >
        {copied ? "コピーしました ✓" : "招待リンクをコピー"}
      </button>
    </div>
  );
}
