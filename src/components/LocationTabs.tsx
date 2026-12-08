"use client";

import { LOCATIONS, LOCATION_LABEL, type Location } from "@/lib/constants";

export type LocationFilter = Location | "all";

const TABS: { value: LocationFilter; label: string }[] = [
  { value: "all", label: "すべて" },
  ...LOCATIONS.map((l) => ({ value: l, label: LOCATION_LABEL[l] })),
];

// 置き場所で絞り込むタブ
export function LocationTabs({
  value,
  onChange,
}: {
  value: LocationFilter;
  onChange: (value: LocationFilter) => void;
}) {
  return (
    <div role="tablist" className="grid grid-cols-4 gap-1 rounded-full bg-zinc-100 p-1">
      {TABS.map((tab) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.value)}
            className={`h-10 rounded-full text-sm font-medium ${
              selected ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
