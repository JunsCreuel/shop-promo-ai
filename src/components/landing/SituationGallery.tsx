"use client";

import { useState } from "react";
import { PrintObject } from "./story/PrintObject";
import { GALLERY_TABS, galleryFor } from "./situationExamples";

/**
 * 첫 화면 상황별 예시: 업종 탭 → 그 업종의 상황 포스터가 멈춘 채 나란히, 장마다 상황 이름.
 * 예전 예시 띠(히어로 바로 아래 가로로 끝없이 흐르는 줄)는 캠펭과 자리·모양이 같아 2026-11-20 사용자 지적으로 뺐다.
 * 이 구역은 PROMO 주문서의 "업종 → 상황 고르기" 구조를 그대로 보여 준다.
 */
export function SituationGallery() {
  const tabs = GALLERY_TABS.filter((t) => galleryFor(t.id).length > 0);
  const [active, setActive] = useState(tabs[0]?.id);
  if (!active) return null;
  const items = galleryFor(active);
  const tabLabel = tabs.find((t) => t.id === active)?.label ?? "";
  return (
    <div className="mt-8 md:mt-10">
      <div role="tablist" aria-label="업종" className="flex gap-6 border-b border-line-soft">
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`sg-tab-${t.id}`}
              aria-selected={on}
              aria-controls="sg-panel"
              onClick={() => setActive(t.id)}
              className={`-mb-px min-h-11 whitespace-nowrap border-b-2 text-base transition-colors ${on ? "border-ink font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <ul id="sg-panel" role="tabpanel" aria-labelledby={`sg-tab-${active}`} className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:mt-10 md:grid-cols-3 md:gap-x-8 md:gap-y-12">
        {items.map((it) => (
          <li key={it.id}>
            <PrintObject out={{ src: it.src, w: it.w, h: it.h, alt: `${tabLabel} ${it.label} 포스터 예시` }} sheen={false} />
            <p className="mt-4 text-sm font-semibold text-ink md:text-base">{it.label}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
