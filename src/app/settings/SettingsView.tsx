"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ErrorToast } from "@/components/ErrorToast";
import { InviteLinkCopy } from "@/components/InviteLinkCopy";
import { LogoutButton } from "@/components/LogoutButton";
import { useRequiredHousehold } from "@/hooks/useHousehold";
import { formatMonthDay } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

// データベースが返す日本語のお知らせはそのまま出し、それ以外は決まった文にする
function toMessage(message: string | undefined, fallback = "外せませんでした") {
  if (message && /[ぁ-んァ-ヶ一-龠]/.test(message)) return message;
  return `${fallback}。通信状態を確かめて、もう一度お試しください。`;
}

// 設定画面：家の名前・招待リンク・メンバー一覧（作成者は外せる）・ログアウト
export function SettingsView() {
  const { state, reload } = useRequiredHousehold();
  // 「外しますか？」を表示しているメンバー
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clearError = useCallback(() => setError(null), []);

  // 参加の申請を許可する／断る（作成者だけ。データベース側でも確かめる）
  const [answering, setAnswering] = useState<string | null>(null);
  const answerRequest = useCallback(
    async (userId: string, approve: boolean) => {
      setAnswering(userId);
      const { error } = await createClient().rpc(
        approve ? "approve_join_request" : "reject_join_request",
        { p_user_id: userId },
      );
      if (error) {
        setError(
          toMessage(error.message, approve ? "許可できませんでした" : "断れませんでした"),
        );
      }
      await reload();
      setAnswering(null);
    },
    [reload],
  );

  const removeMember = useCallback(
    async (userId: string) => {
      setRemoving(true);
      const { error } = await createClient().rpc("remove_member", { p_user_id: userId });
      setRemoving(false);
      setConfirming(null);
      if (error) setError(toMessage(error.message));
      // 成功しても失敗しても、今の家とメンバー（新しい招待リンク）を読み直す
      reload();
    },
    [reload],
  );

  if (state.status === "error") {
    return <p className="m-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{state.message}</p>;
  }
  if (state.status !== "ready") {
    return <p className="mt-24 text-center text-sm text-zinc-500">読み込み中…</p>;
  }

  const { household, members, requests, userId } = state;
  const isOwner = household.owner_id === userId;

  return (
    <div className="flex flex-col gap-8 px-4 pb-10">
      <header className="flex items-center gap-2 pt-4">
        <Link href="/" className="flex h-11 items-center px-2 text-sm text-zinc-600">
          ← 一覧へ
        </Link>
        <h1 className="text-xl font-bold">設定</h1>
      </header>

      <ErrorToast message={error} onClose={clearError} />

      {isOwner && requests.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-red-600">参加の申請（{requests.length}件）</h2>
          <p className="text-sm leading-6 text-zinc-600">
            知っている家族か確かめてから許可してください。許可すると、この家の食材が見られるようになります。
          </p>
          <ul className="flex flex-col divide-y divide-zinc-100 rounded-xl border border-red-200 bg-red-50/40">
            {requests.map((r) => (
              <li key={r.user_id} className="flex flex-col gap-2 px-4 py-3">
                <p className="flex items-baseline gap-2">
                  <span className="min-w-0 truncate font-medium">{r.display_name}</span>
                  <span className="shrink-0 text-xs text-zinc-500">
                    {formatMonthDay(r.created_at)} に申請
                  </span>
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={answering !== null}
                    onClick={() => answerRequest(r.user_id, true)}
                    className="h-11 flex-1 rounded-full bg-emerald-600 text-sm font-bold text-white active:bg-emerald-700 disabled:opacity-60"
                  >
                    {answering === r.user_id ? "処理しています…" : "許可する"}
                  </button>
                  <button
                    type="button"
                    disabled={answering !== null}
                    onClick={() => answerRequest(r.user_id, false)}
                    className="h-11 flex-1 rounded-full border border-zinc-300 bg-white text-sm text-zinc-700 active:bg-zinc-50 disabled:opacity-60"
                  >
                    断る
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-zinc-500">家の名前</h2>
        <p className="text-lg font-medium">{household.name}</p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-zinc-500">家族を招待</h2>
        <p className="text-sm leading-6 text-zinc-600">
          このリンクを家族やパートナーに送ってください。開いて Google でログインすると、参加の申請が届きます。
          {isOwner ? "申請が届いたら、この画面で許可してください。" : "家を作った人が許可すると参加できます。"}
          メンバーを外すと、招待リンクは新しくなります。
        </p>
        <InviteLinkCopy token={household.invite_token} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-zinc-500">メンバー（{members.length}人）</h2>
        <ul className="flex flex-col divide-y divide-zinc-100 rounded-xl border border-zinc-200">
          {members.map((m) => {
            const canRemove = isOwner && m.user_id !== userId;
            if (confirming === m.user_id) {
              return (
                <li key={m.user_id} className="flex flex-col gap-2 bg-red-50 px-4 py-3">
                  <p className="text-sm">{m.display_name}さんを外しますか？</p>
                  <p className="text-xs text-zinc-500">
                    外すと、この家の食材が見えなくなります。招待リンクも新しくなります。
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={removing}
                      onClick={() => removeMember(m.user_id)}
                      className="h-11 flex-1 rounded-full bg-red-600 text-sm font-bold text-white active:bg-red-700 disabled:opacity-60"
                    >
                      {removing ? "外しています…" : "外す"}
                    </button>
                    <button
                      type="button"
                      disabled={removing}
                      onClick={() => setConfirming(null)}
                      className="h-11 flex-1 rounded-full border border-zinc-300 text-sm text-zinc-700 active:bg-zinc-50 disabled:opacity-60"
                    >
                      やめる
                    </button>
                  </div>
                </li>
              );
            }
            return (
              <li key={m.user_id} className="flex min-h-12 items-center gap-2 px-4">
                <span className="min-w-0 truncate">{m.display_name}</span>
                {m.user_id === household.owner_id && (
                  <span className="shrink-0 text-xs text-zinc-500">（作成者）</span>
                )}
                {m.user_id === userId && <span className="shrink-0 text-xs text-zinc-500">（自分）</span>}
                {canRemove && (
                  <button
                    type="button"
                    onClick={() => setConfirming(m.user_id)}
                    aria-label={`${m.display_name}さんを外す`}
                    className="ml-auto flex h-11 shrink-0 items-center px-3 text-sm text-red-600 active:bg-red-50"
                  >
                    外す
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <LogoutButton />
    </div>
  );
}
