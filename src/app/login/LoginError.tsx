"use client";

import { useSearchParams } from "next/navigation";

// ログインに失敗して戻ってきたとき（?error=1）にお知らせを出す
export function LoginError() {
  const searchParams = useSearchParams();
  if (!searchParams.get("error")) return null;

  return (
    <p className="w-full rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
      ログインできませんでした。もう一度お試しください。
    </p>
  );
}
