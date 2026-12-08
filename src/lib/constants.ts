// 状態・置き場所の「データベースの値」と「画面の表示」の対応表。
// 画面ごとに文字を直書きせず、必ずここから使う。

export const STATUSES = ["ok", "low", "out"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  ok: "ある",
  low: "少ない",
  out: "ない",
};

// 状態ボタンの色
export const STATUS_STYLE: Record<Status, string> = {
  ok: "bg-emerald-600 text-white",
  low: "bg-amber-400 text-amber-950",
  out: "bg-zinc-200 text-zinc-600",
};

// タップするたびに ある → 少ない → ない → ある
export function nextStatus(status: Status): Status {
  if (status === "ok") return "low";
  if (status === "low") return "out";
  return "ok";
}

// 買い物モードに出す（買う必要がある）状態
export const NEEDS_BUYING: readonly Status[] = ["low", "out"];
export function needsBuying(status: Status): boolean {
  return NEEDS_BUYING.includes(status);
}

export const LOCATIONS =["fridge", "freezer", "pantry"] as const;
export type Location = (typeof LOCATIONS)[number];

export const LOCATION_LABEL: Record<Location, string> = {
  fridge: "冷蔵",
  freezer: "冷凍",
  pantry: "常温",
};

// 入力できる文字数（データベースの制限と同じ）
export const ITEM_NAME_MAX = 40;
export const AMOUNT_MAX = 20;
