"use client";

import { STATUS_LABEL, STATUS_STYLE } from "@/lib/constants";
import { formatMonthDay } from "@/lib/format";
import type { Item } from "@/lib/types";

// 食材1行：名前・量メモ・最終更新者（タップで編集）と、状態ボタン（タップで切替）
export function ItemRow({
  item,
  updaterName,
  onStatusClick,
  onEdit,
}: {
  item: Item;
  updaterName: string | null;
  onStatusClick: (item: Item) => void;
  onEdit?: (item: Item) => void;
}) {
  const updated = formatMonthDay(item.updated_at);
  const info = (
    <>
      <span className="flex items-baseline gap-2">
        <span className="truncate text-base font-medium">{item.name}</span>
        {item.amount && <span className="shrink-0 text-sm text-zinc-600">{item.amount}</span>}
      </span>
      <span className="text-xs text-zinc-400">
        {updaterName ? `${updaterName}さんが ${updated} に更新` : `${updated} に更新`}
      </span>
    </>
  );

  return (
    <li className="flex min-h-16 items-center gap-3 px-4 py-2">
      {onEdit ? (
        <button
          type="button"
          onClick={() => onEdit(item)}
          className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left"
        >
          {info}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">{info}</div>
      )}
      <button
        type="button"
        onClick={() => onStatusClick(item)}
        aria-label={`${item.name}の状態：${STATUS_LABEL[item.status]}（タップで切り替え）`}
        className={`h-11 w-20 shrink-0 rounded-full text-sm font-bold transition-colors ${STATUS_STYLE[item.status]}`}
      >
        {STATUS_LABEL[item.status]}
      </button>
    </li>
  );
}
