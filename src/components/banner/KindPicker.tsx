"use client";

import { BANNER_TYPES, BANNER_TYPE_SPECS, type BannerType } from "@/lib/banner/spec";
import { cn } from "@/lib/utils/cn";

/** 1단계: 배너 종류 고르기 (이벤트 / 메뉴·가격표 / 공지) */
export function KindPicker({ value, onChange }: { value: BannerType; onChange: (kind: BannerType) => void }) {
  return (
    <div role="radiogroup" aria-label="배너 종류" className="grid gap-2 sm:grid-cols-3">
      {BANNER_TYPES.map((kind) => {
        const spec = BANNER_TYPE_SPECS[kind];
        const selected = kind === value;
        return (
          <button
            key={kind}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(kind)}
            className={cn(
              "min-h-11 rounded-xl border px-4 py-3 text-left transition-colors",
              selected ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-line bg-surface hover:bg-subtle",
            )}
          >
            <span className={cn("block text-[15px] font-bold", selected ? "text-brand-800" : "text-ink")}>{spec.label}</span>
            <span className="mt-0.5 block text-sm leading-snug text-muted">{spec.description}</span>
          </button>
        );
      })}
    </div>
  );
}
