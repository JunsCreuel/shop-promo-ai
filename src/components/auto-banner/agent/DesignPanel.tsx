"use client";

import type { ReactNode } from "react";
import type { Brief } from "../brief";
import { isFullSize, lookChoices } from "../fullEngine";
import { situationById } from "../situations";
import { DesignGallery, type Suggestion } from "./DesignGallery";
import type { GalleryGoods } from "./gallery";
import { WEB_KEYS, eventSafe, isWebGoods, webChoices } from "./webFlow";

/** 넓은 화면에서 입력창의 디자인 칩 · "디자인 예시 보기"가 아래 판 대신 이 패널로 옮겨 간다 */
export const DESIGN_PANEL_ID = "design-panel";

/** 넓은 화면(xl)인지 — 이때는 디자인 예시가 오른쪽 패널에 늘 보인다 */
export function wideScreen(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches;
}

/** 디자인 칩을 누르면 패널을 잠깐 짚는다 (P-028 D "판 맨 위로 · 살짝 강조"): 안쪽 2px ink 테두리 0.9초 */
export function flashPanel(el: HTMLElement): void {
  el.setAttribute("data-flash", "");
  window.setTimeout(() => el.removeAttribute("data-flash"), 900);
}

/**
 * PC 오른쪽 디자인 예시 패널 (P-019 ②, 대표 "오른쪽 패널은 디자인 레퍼런스"). 첫 화면부터 늘 편다 (P-028 D).
 * P-028 E (2026-12-01 대표 Genspark 갤러리 "이런 식으로 세분화"): 갈래 탭 + 큰 카드 갤러리 (DesignGallery). 누르면 입력창 디자인 칩에 골라진다 (2개까지).
 * 전단지 같은 예전 엔진 상품은 갤러리 아래 세부 설정 (6장 질문 4).
 */
export function DesignPanel({
  brief,
  onBrief,
  size,
  personal,
  maxLooks,
  options,
  onGoods,
  onSuggest,
  locked,
  photo = false,
}: {
  brief: Brief;
  onBrief: (patch: Partial<Brief>) => void;
  size: string;
  personal: boolean;
  maxLooks: number;
  options: ReactNode;
  onGoods: (id: GalleryGoods) => void;
  onSuggest: (s: Suggestion) => void;
  locked: (id: GalleryGoods) => boolean;
  /** 상품 사진을 넣었나 (P-032 ②) */ photo?: boolean;
}) {
  const full = isFullSize(size);
  const choices = isWebGoods(size)
    ? webChoices(brief.extra[WEB_KEYS.place], photo)
    : eventSafe(lookChoices(brief.industry, situationById(brief.situation), size), {
        personal,
        situation: brief.situation,
      });
  const chosen = brief.looks.filter((l) => choices.includes(l));

  return (
    <section
      id={DESIGN_PANEL_ID}
      tabIndex={-1}
      aria-label="디자인 예시"
      className="min-h-full px-6 py-8 outline-none transition-shadow duration-300 ease-out data-[flash]:shadow-[inset_0_0_0_2px_var(--color-ink)] motion-reduce:transition-none 2xl:px-10"
    >
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">디자인</h2>
        {full && (
          <span className="text-sm tabular-nums text-muted">{`${chosen.length}/${maxLooks}`}</span>
        )}
      </div>
      <DesignGallery
        brief={brief}
        size={size}
        personal={personal}
        maxLooks={maxLooks}
        locked={locked}
        onBrief={onBrief}
        onGoods={onGoods}
        onSuggest={onSuggest}
        wide
        photo={photo}
      />
      {!full && (
        <div className="mt-10">
          <p className="mb-3 text-sm font-semibold text-ink">세부 설정</p>
          {options}
        </div>
      )}
    </section>
  );
}
