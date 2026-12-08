const monthDay = new Intl.DateTimeFormat("ja-JP", {
  month: "numeric",
  day: "numeric",
  timeZone: "Asia/Tokyo",
});

// 日時を「12/7」の形にする
export function formatMonthDay(iso: string) {
  return monthDay.format(new Date(iso));
}
