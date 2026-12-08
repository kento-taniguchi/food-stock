"use client";

import { useEffect, useMemo, useRef } from "react";
import type { Item, Member } from "@/lib/types";

// 最終更新者の id → 名前 の対応表を作る（「〇〇さんが 12/8 に更新」の表示用）。
// 途中で家に参加した人が食材を変えると、その人の名前がまだ手元に無い。
// 知らない更新者を見つけたら、家とメンバーを読み直す（同じ人で何度も読み直さない）。
export function useMemberNames(members: Member[] | null, items: Item[], reload: () => void) {
  const names = useMemo(
    () => new Map(members?.map((m) => [m.user_id, m.display_name]) ?? []),
    [members],
  );

  const checked = useRef(new Set<string>());
  useEffect(() => {
    if (!members) return;
    const unknown = items.find(
      (i) => i.updated_by && !names.has(i.updated_by) && !checked.current.has(i.updated_by),
    )?.updated_by;
    if (!unknown) return;
    checked.current.add(unknown);
    reload();
  }, [members, items, names, reload]);

  return names;
}
