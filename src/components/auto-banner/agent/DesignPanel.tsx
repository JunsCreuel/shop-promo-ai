"use client";

import type { ReactNode } from "react";
import { INDUSTRIES, INDUSTRY_TILES, type Brief } from "../brief";
import { LOOK_INFO, briefLooks, isFullSize, lookChoices } from "../fullEngine";
import { situationById } from "../situations";
import { LookGrid, nextLooks } from "./LookGrid";
import { sampleImage } from "./sampleCopy";
import { goodLabel } from "./goods";
import { WEB_KEYS, isWebGoods, webChoices, webLooks } from "./webFlow";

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
 * PC 오른쪽 디자인 예시 패널 (P-019 ②, 안 = docs/design/ux-review-2026-11-26/agent-create.md 1·4장, 대표 "오른쪽 패널은 디자인 레퍼런스").
 * 예전 실시간 미리보기(LivePreview) 자리. 그 업종 · 그 상황에서 고를 수 있는 기법 견본(INDUSTRY_LOOKS · INDUSTRY_AVOID 는 lookChoices 가 거름)을 늘 펼쳐 두고,
 * 누르면 입력창 디자인 칩에 골라진다 (2개까지). 고른 것은 위 "고른 디자인"으로 올라간다. 업종을 모르면 열린 업종 공통 견본(음식점·카페 그림).
 * 전단지 같은 예전 엔진 상품은 기법 대신 세부 설정 (6장 질문 4). 결과(③)는 기능전담팀 3 디자인 화면 부품이 정리된 뒤 이 자리에.
 */
export function DesignPanel({ brief, onBrief, size, personal, maxLooks, options }: { brief: Brief; onBrief: (patch: Partial<Brief>) => void; size: string; personal: boolean; maxLooks: number; options: ReactNode }) {
  const sit = situationById(brief.situation);
  const full = isFullSize(size);
  // 웹배너 = 웹배너 틀 셋, 업종 견본 없이 (P-028 C · 포스터 디자인팀 메모 1)
  const web = isWebGoods(size);
  const place = brief.extra[WEB_KEYS.place];
  const choices = web ? webChoices(place) : lookChoices(brief.industry, sit, size);
  const lookIndustry = web ? "" : brief.industry;
  const chosen = brief.looks.filter((l) => choices.includes(l));
  const rest = choices.filter((l) => !chosen.includes(l));
  // 실제 견본 그림이 먼저 크게, 짜임 그림(회색 선)만 있는 칸은 뒤에 작게 (P-028 D 대표 "젠스파크처럼 우측에 크게")
  const real = (l: (typeof choices)[number]) => Boolean(sampleImage(l, lookIndustry, size, personal));
  const restReal = rest.filter(real);
  const restSketch = rest.filter((l) => !real(l));
  const industry = INDUSTRY_TILES.find((i) => !i.later && (i.members as readonly string[]).includes(brief.industry))?.label ?? INDUSTRIES.find((i) => i.id === brief.industry)?.label;
  const head = [personal || web ? null : industry, goodLabel(size, personal)].filter(Boolean).join(" · ");
  const toggle = (id: (typeof choices)[number]) => onBrief({ looks: nextLooks(chosen, id, maxLooks) });
  const auto = chosen.length === 0;

  return (
    <section id={DESIGN_PANEL_ID} tabIndex={-1} aria-label="디자인 예시" className="min-h-full px-6 py-8 outline-none transition-shadow duration-300 ease-out data-[flash]:shadow-[inset_0_0_0_2px_var(--color-ink)] motion-reduce:transition-none 2xl:px-10">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">{full ? "디자인" : "세부 설정"}</h2>
        {full && <span className="text-sm tabular-nums text-muted">{`${chosen.length}/${maxLooks}`}</span>}
      </div>
      {head && <p className="mt-1 text-sm text-muted">{head}</p>}

      {full ? (
        <>
          <div className="mt-5">
            <button type="button" onClick={() => onBrief({ looks: [] })} aria-pressed={auto} className={`press inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold ${auto ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-body hover:border-ink"}`}>
              추천 디자인
            </button>
            {auto && <p className="mt-2 text-sm text-muted">{(web ? webLooks([], maxLooks, brief.situation, place) : briefLooks([], maxLooks, brief.industry, sit, size)).map((l) => LOOK_INFO[l].name).join(" · ")}</p>}
          </div>
          {chosen.length > 0 && (
            <div className="mt-6">
              <p className="mb-3 text-sm font-semibold text-ink">고른 디자인</p>
              <LookGrid looks={chosen} chosen={chosen} industry={lookIndustry} size={size} personal={personal} onToggle={toggle} label="고른 디자인" className="grid-cols-2" />
            </div>
          )}
          <div className="mt-6">
            {chosen.length > 0 && <p className="mb-3 text-sm font-semibold text-ink">다른 디자인</p>}
            {restReal.length > 0 && <LookGrid looks={restReal} chosen={chosen} industry={lookIndustry} size={size} personal={personal} onToggle={toggle} label="디자인" className="grid-cols-2" />}
            {/* 짜임 그림만 있는 칸: 뒤에 작게 (견본 그림이 하나도 없는 상품이면 이것만 — "견본 준비 중" 같은 말 없이) */}
            {restSketch.length > 0 && (
              <LookGrid looks={restSketch} chosen={chosen} industry={lookIndustry} size={size} personal={personal} onToggle={toggle} label={restReal.length ? "다른 짜임" : "디자인"} className={`grid-cols-3 2xl:grid-cols-4 ${restReal.length ? "mt-8" : ""}`} />
            )}
          </div>
        </>
      ) : (
        <div className="mt-6">{options}</div>
      )}
    </section>
  );
}
