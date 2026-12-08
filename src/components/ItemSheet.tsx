"use client";

import { useEffect, useState } from "react";
import {
  AMOUNT_MAX,
  ITEM_NAME_MAX,
  LOCATIONS,
  LOCATION_LABEL,
  STATUSES,
  STATUS_LABEL,
  type Location,
} from "@/lib/constants";
import type { Item, ItemInput } from "@/lib/types";

type Result = { error?: string };

// 下から出る入力パネル。item があれば編集、無ければ追加。
export function ItemSheet({
  item,
  defaultLocation,
  onSave,
  onDelete,
  onClose,
}: {
  item: Item | null;
  defaultLocation: Location;
  onSave: (input: ItemInput) => Promise<Result>;
  onDelete: (item: Item) => Promise<Result>;
  onClose: () => void;
}) {
  const [form, setForm] = useState<ItemInput>(() => ({
    name: item?.name ?? "",
    location: item?.location ?? defaultLocation,
    status: item?.status ?? "ok",
    amount: item?.amount ?? "",
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Esc キーで閉じる
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError(null);
    const result = await onSave(form);
    if (result.error) {
      setError(result.error);
      setSaving(false);
      return;
    }
    onClose();
  }

  async function handleDelete() {
    if (!item) return;
    if (!window.confirm(`「${item.name}」を削除しますか？`)) return;
    setSaving(true);
    const result = await onDelete(item);
    if (result.error) {
      setError(result.error);
      setSaving(false);
      return;
    }
    onClose();
  }

  const isOut = form.status === "out";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={item ? "食材を編集" : "食材を追加"}
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-5 overflow-y-auto rounded-t-2xl bg-white px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{item ? "食材を編集" : "食材を追加"}</h2>
          <button type="button" onClick={onClose} className="h-11 px-2 text-sm text-zinc-500">
            閉じる
          </button>
        </div>

        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">名前</span>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="例：卵"
            maxLength={ITEM_NAME_MAX}
            required
            autoFocus={!item}
            className="h-12 rounded-lg border border-zinc-300 px-4 text-base outline-none focus:border-emerald-600"
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">置き場所</legend>
          <Segmented
            options={LOCATIONS.map((l) => ({ value: l, label: LOCATION_LABEL[l] }))}
            value={form.location}
            onChange={(location) => setForm({ ...form, location })}
          />
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">状態</legend>
          <Segmented
            options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
            value={form.status}
            onChange={(status) =>
              // 「ない」にしたら量メモは消える（データベース側でも同じ決まり）
              setForm({ ...form, status, amount: status === "out" ? "" : form.amount })
            }
          />
        </fieldset>

        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">
            量メモ <span className="font-normal text-zinc-400">（任意）</span>
          </span>
          <input
            type="text"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder={isOut ? "「ない」のときは入力できません" : "例：6個、1/4、半分"}
            maxLength={AMOUNT_MAX}
            disabled={isOut}
            className="h-12 rounded-lg border border-zinc-300 px-4 text-base outline-none focus:border-emerald-600 disabled:bg-zinc-50"
          />
        </label>

        {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        <button
          type="submit"
          disabled={saving || !form.name.trim()}
          className="h-12 rounded-full bg-emerald-600 text-base font-medium text-white active:bg-emerald-700 disabled:opacity-50"
        >
          {saving ? "保存しています…" : item ? "保存する" : "追加する"}
        </button>

        {item && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={saving}
            className="h-11 text-sm text-red-600 disabled:opacity-50"
          >
            この食材を削除
          </button>
        )}
      </form>
    </div>
  );
}

// 選択肢を横に並べたボタン
function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`h-11 rounded-lg border text-sm font-medium ${
            o.value === value
              ? "border-emerald-600 bg-emerald-50 text-emerald-800"
              : "border-zinc-300 text-zinc-600"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
