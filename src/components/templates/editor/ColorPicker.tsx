"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BrandColors } from "@/lib/types";
import { isHexColor } from "@/lib/templates/colors";
import type { ColorsRequest } from "@/lib/templates/requests";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { postJson } from "./api";

/**
 * 페이지 색 고르기: 템플릿 기본 색, 추천 색 묶음, 직접 고르기.
 * 글자가 잘 읽히도록 대비는 템플릿이 자동으로 맞춘다 (src/lib/templates/colors.ts).
 */
export function ColorPicker({
  shopId,
  current,
  defaults,
  presets,
}: {
  shopId: string;
  /** 지금 저장된 브랜드 색 (null = 템플릿 기본 색) */
  current: BrandColors | null;
  /** 템플릿 기본 색 */
  defaults: BrandColors;
  presets: Array<BrandColors & { name: string }>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [custom, setCustom] = useState<BrandColors>(current ?? defaults);
  const [saving, setSaving] = useState(false);

  const sameAs = (a: BrandColors | null, b: BrandColors | null) =>
    a !== null && b !== null && a.primary.toUpperCase() === b.primary.toUpperCase() && a.accent.toUpperCase() === b.accent.toUpperCase();

  async function save(brandColors: BrandColors | null) {
    if (brandColors && (!isHexColor(brandColors.primary) || !isHexColor(brandColors.accent))) return;
    setSaving(true);
    const res = await postJson("/api/landing/colors", { shopId, brandColors } satisfies ColorsRequest);
    setSaving(false);
    if (!res.ok) {
      toast.show(res.message, "error");
      return;
    }
    if (brandColors) setCustom(brandColors);
    toast.show("색을 바꿨어요", "success");
    router.refresh();
  }

  const swatches: Array<{ key: string; name: string; colors: BrandColors | null; shown: BrandColors }> = [
    { key: "default", name: "기본 색", colors: null, shown: defaults },
    ...presets
      .filter((p) => !sameAs(p, defaults))
      .map((p) => ({ key: p.name, name: p.name, colors: { primary: p.primary, accent: p.accent }, shown: p })),
  ];

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="추천 색" className="flex flex-wrap gap-2">
        {swatches.map((s) => {
          const selected = s.colors === null ? current === null : sameAs(current, s.colors);
          return (
            <button
              key={s.key}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={saving}
              onClick={() => save(s.colors)}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-full border bg-surface py-1.5 pr-4 pl-1.5 text-[15px] font-medium",
                selected ? "border-brand-600 ring-2 ring-brand-200" : "border-line hover:bg-subtle",
              )}
            >
              <span aria-hidden className="flex">
                <span className="h-7 w-7 rounded-full border border-black/10" style={{ background: s.shown.primary }} />
                <span className="-ml-2 h-7 w-7 rounded-full border border-black/10" style={{ background: s.shown.accent }} />
              </span>
              {s.name}
            </button>
          );
        })}
      </div>

      <details className="rounded-xl border border-line bg-surface px-4 py-2">
        <summary className="flex min-h-10 cursor-pointer items-center text-[15px] font-semibold text-ink">색 직접 고르기</summary>
        <div className="flex flex-wrap items-end gap-4 py-3">
          <label className="flex items-center gap-2 text-[15px]">
            <input
              type="color"
              value={custom.primary}
              onChange={(e) => setCustom({ ...custom, primary: e.target.value })}
              className="h-11 w-14 cursor-pointer rounded-lg border border-line bg-surface"
            />
            주 색 (버튼)
          </label>
          <label className="flex items-center gap-2 text-[15px]">
            <input
              type="color"
              value={custom.accent}
              onChange={(e) => setCustom({ ...custom, accent: e.target.value })}
              className="h-11 w-14 cursor-pointer rounded-lg border border-line bg-surface"
            />
            포인트 색
          </label>
          <Button size="md" loading={saving} onClick={() => save(custom)}>
            이 색으로 저장
          </Button>
        </div>
        <p className="pb-2 text-sm text-muted">글자가 잘 보이도록 밝기는 자동으로 맞춰져요.</p>
      </details>
    </div>
  );
}
