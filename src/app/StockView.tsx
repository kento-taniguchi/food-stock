"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ErrorToast } from "@/components/ErrorToast";
import { ItemRow } from "@/components/ItemRow";
import { ItemSheet } from "@/components/ItemSheet";
import { LocationTabs, type LocationFilter } from "@/components/LocationTabs";
import { useRequiredHousehold } from "@/hooks/useHousehold";
import { useItems } from "@/hooks/useItems";
import { useMemberNames } from "@/hooks/useMemberNames";
import { LOCATIONS, LOCATION_LABEL, needsBuying } from "@/lib/constants";
import type { Item } from "@/lib/types";

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name, "ja");

// ストック一覧（トップ画面）
export function StockView() {
  const { state, reload } = useRequiredHousehold();
  const ready = state.status === "ready" ? state : null;
  const { items, loading, error, clearError, cycleStatus, addItem, updateItem, deleteItem } =
    useItems(ready?.household.id ?? null, ready?.userId ?? null);

  const [filter, setFilter] = useState<LocationFilter>("all");
  // undefined：閉じている／null：追加／Item：編集
  const [editing, setEditing] = useState<Item | null | undefined>(undefined);
  const closeSheet = useCallback(() => setEditing(undefined), []);

  // 最終更新者の id → 名前
  const memberNames = useMemberNames(ready?.members ?? null, items, reload);

  if (state.status === "error") {
    return <p className="m-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{state.message}</p>;
  }
  if (!ready || loading) {
    return <p className="mt-24 text-center text-sm text-zinc-500">読み込み中…</p>;
  }

  // 買い物モードに出る（少ない・ない）食材の数
  const toBuyCount = items.filter((i) => needsBuying(i.status)).length;

  // 表示する食材を、置き場所ごとにまとめる
  const sections = (filter === "all" ? LOCATIONS : [filter])
    .map((location) => ({
      location,
      items: items.filter((i) => i.location === location).sort(byName),
    }))
    .filter((s) => filter !== "all" || s.items.length > 0);

  const renderRow = (item: Item) => (
    <ItemRow
      key={item.id}
      item={item}
      updaterName={item.updated_by ? (memberNames.get(item.updated_by) ?? null) : null}
      onStatusClick={cycleStatus}
      onEdit={setEditing}
    />
  );

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 flex flex-col gap-3 bg-white/95 px-4 pt-4 pb-3 backdrop-blur">
        <div className="flex items-center justify-between">
          <h1 className="min-w-0 truncate text-xl font-bold">{ready.household.name}</h1>
          <div className="flex shrink-0 items-center gap-1">
            <Link
              href="/shopping"
              className="flex h-11 items-center gap-1 rounded-full border border-emerald-600 px-4 text-sm font-bold text-emerald-700 active:bg-emerald-50"
            >
              買い物
              <span className="text-xs font-normal">{toBuyCount}件</span>
            </Link>
            <Link
              href="/settings"
              aria-label={
                ready.requests.length > 0 ? `設定（参加の申請が${ready.requests.length}件）` : undefined
              }
              className="flex h-11 items-center gap-1 px-2 text-sm text-zinc-600"
            >
              設定
              {ready.requests.length > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
                  {ready.requests.length}
                </span>
              )}
            </Link>
          </div>
        </div>
        <LocationTabs value={filter} onChange={setFilter} />
      </header>

      <ErrorToast message={error} onClose={clearError} />

      <div className="flex flex-col gap-4 px-4 pb-28">
        {items.length === 0 ? (
          <p className="mt-16 text-center text-sm leading-6 text-zinc-500">
            まだ食材がありません。
            <br />
            右下の「＋」から追加しましょう。
          </p>
        ) : (
          sections.map((section) => (
            <section key={section.location} className="flex flex-col gap-1">
              {filter === "all" && (
                <h2 className="px-1 text-sm font-medium text-zinc-500">
                  {LOCATION_LABEL[section.location]}
                </h2>
              )}
              {section.items.length === 0 ? (
                <p className="py-8 text-center text-sm text-zinc-500">
                  {LOCATION_LABEL[section.location]}の食材はまだありません。
                </p>
              ) : (
                <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                  {section.items.map(renderRow)}
                </ul>
              )}
            </section>
          ))
        )}
      </div>

      <button
        type="button"
        onClick={() => setEditing(null)}
        aria-label="食材を追加"
        className="fixed right-[max(1.25rem,calc(50%-14rem+1.25rem))] bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-20 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-3xl text-white shadow-lg active:bg-emerald-700"
      >
        ＋
      </button>

      {editing !== undefined && (
        <ItemSheet
          key={editing?.id ?? "new"}
          item={editing}
          defaultLocation={filter === "all" ? "fridge" : filter}
          onSave={(input) => (editing ? updateItem(editing.id, input) : addItem(input))}
          onDelete={deleteItem}
          onClose={closeSheet}
        />
      )}
    </div>
  );
}
