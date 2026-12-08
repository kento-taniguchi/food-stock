"use client";

import { useEffect } from "react";

// 失敗のお知らせ。画面の上に出て、数秒で消える。
export function ErrorToast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;
  return (
    <p
      role="alert"
      className="fixed inset-x-4 top-4 z-40 mx-auto max-w-md rounded-lg bg-red-600 px-4 py-3 text-sm text-white shadow-lg"
    >
      {message}
    </p>
  );
}
