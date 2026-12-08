import { Suspense } from "react";
import { InviteJoin } from "./InviteJoin";

export default function InvitePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <Suspense fallback={<p className="text-center text-sm text-zinc-500">読み込み中…</p>}>
        <InviteJoin />
      </Suspense>
    </main>
  );
}
