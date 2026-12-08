"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ErrorToast } from "@/components/ErrorToast";
import { useRequiredHousehold } from "@/hooks/useHousehold";
import { useItems } from "@/hooks/useItems";
import { useMemberNames } from "@/hooks/useMemberNames";
import {
  LOCATIONS,
  LOCATION_LABEL,
  STATUS_LABEL,
  STATUS_STYLE,
  needsBuying,
} from "@/lib/constants";
import { formatMonthDay } from "@/lib/format";
import type { Item } from "@/lib/types";

// 「買った ✓」を表示しておく時間
const BOUGHT_SHOW_MS = 3000;

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name, "ja");

// 買い物モード：「少ない・ない」の食材だけを出し、タップで「ある」に戻す（F-08）
export function ShoppingView() {
  const { state, reload } = useRequiredHousehold();
  const ready = state.status === "ready" ? state : null;
  const { items, loading, error, clearError, setStatus } = useItems(
    ready?.household.id ?? null,
    ready?.userId ?? null,
  );
  const memberNames = useMemberNames(ready?.members ?? null, items, reload);

  // タップして「買った ✓」を表示している食材の ID
  const [bought, setBought] = useState<Set<string>>(() => new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // 画面を離れたら、消すための待ち時間をすべて止める
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const unmark = useCallback((id: string) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setBought((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  // 買った：すぐ「買った ✓」にして「ある」に保存し、少ししたら一覧から消す。失敗したらすぐ元に戻す。
  const buy = useCallback(
    async (item: Item) => {
      if (timers.current.has(item.id)) return;
      setBought((prev) => new Set(prev).add(item.id));
      timers.current.set(
        item.id,
        setTimeout(() => unmark(item.id), BOUGHT_SHOW_MS),
      );
      const ok = await setStatus(item, "ok");
      if (!ok) unmark(item.id);
    },
    [setStatus, unmark],
  );

  if (state.status === "error") {
    return <p className="m-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{state.message}</p>;
  }
  if (!ready || loading) {
    return <p className="mt-24 text-center text-sm text-zinc-500">読み込み中…</p>;
  }

  // 買う物（少ない・ない）と、「買った ✓」を表示中の物を、置き場所ごとにまとめる
  const toShow = items.filter((i) => bought.has(i.id) || needsBuying(i.status));
  const sections = LOCATIONS.map((location) => ({
    location,
    items: toShow.filter((i) => i.location === location).sort(byName),
  })).filter((s) => s.items.length > 0);

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 flex flex-col gap-1 bg-white/95 px-4 pt-4 pb-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <Link href="/" className="-ml-2 flex h-11 items-center px-2 text-sm text-zinc-600">
            ← ストック
          </Link>
          <h1 className="text-xl font-bold">買い物リスト</h1>
        </div>
        <p className="text-sm text-zinc-500">
          買った食材をタップすると「{STATUS_LABEL.ok}」に戻ります。
        </p>
      </header>

      <ErrorToast message={error} onClose={clearError} />

      <div className="flex flex-col gap-4 px-4 pb-12">
        {sections.length === 0 ? (
          <p className="mt-16 text-center text-sm leading-6 text-zinc-500">
            買う物はありません。
            <br />
            「{STATUS_LABEL.low}」「{STATUS_LABEL.out}」の食材がここに出ます。
          </p>
        ) : (
          sections.map((section) => (
            <section key={section.location} className="flex flex-col gap-1">
              <h2 className="px-1 text-sm font-medium text-zinc-500">
                {LOCATION_LABEL[section.location]}
              </h2>
              <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                {section.items.map((item) => {
                  const isBought = bought.has(item.id);
                  const updater = item.updated_by ? memberNames.get(item.updated_by) : null;
                  const updated = formatMonthDay(item.updated_at);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        disabled={isBought}
                        onClick={() => buy(item)}
                        aria-label={
                          isBought
                            ? `${item.name}：買った`
                            : `${item.name}（${STATUS_LABEL[item.status]}）：タップで「${STATUS_LABEL.ok}」に戻す`
                        }
                        className={`flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left transition-colors ${
                          isBought ? "bg-emerald-50" : "active:bg-zinc-50"
                        }`}
                      >
                        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                          <span className="flex items-baseline gap-2">
                            <span
                              className={`truncate text-base font-medium ${isBought ? "text-zinc-400 line-through" : ""}`}
                            >
                              {item.name}
                            </span>
                            {item.amount && !isBought && (
                              <span className="shrink-0 text-sm text-zinc-600">{item.amount}</span>
                            )}
                          </span>
                          <span className="text-xs text-zinc-400">
                            {updater ? `${updater}さんが ${updated} に更新` : `${updated} に更新`}
                          </span>
                        </span>
                        {isBought ? (
                          <span className="flex h-11 w-24 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                            買った ✓
                          </span>
                        ) : (
                          <span
                            className={`flex h-11 w-20 shrink-0 items-center justify-center rounded-full text-sm font-bold ${STATUS_STYLE[item.status]}`}
                          >
                            {STATUS_LABEL[item.status]}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
