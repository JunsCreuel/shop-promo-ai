"use client";

import { useState, type ReactNode } from "react";
import type { IndustryId } from "../brief";
import { CHAT_GOODS, goodPreviews } from "./goods";

/** 아이콘 줄에 놓이는 상품 (이름은 가게/개인 탭에 따라, soon = 준비 중, lock = "○○ 전용") */
export type RowGood = {
  id: string;
  name: string;
  /** 휴대폰 칸에 들어가는 짧은 이름 (한 줄, 2026-11-28 팀장 "인스타 / 피드 두 줄") */ short?: string;
  spec: string;
  soon: boolean;
  lock: string | null;
};

/**
 * 상품 아이콘 (P-020 A). 색은 PROMO 색만 (2026-11-28 대표 "색깔은 기존 우리 프로모 색깔"): 선 = ink, 고른 것 = brand-500, 준비 중 = faint.
 * 준비 중 · 잠긴 상품은 회색(faint) 선.
 */
const ICONS: Record<string, { path: ReactNode }> = {
  a2: {
    path: (
      <>
        <rect x="5.5" y="3" width="13" height="18" rx="1.5" />
        <path d="M8.5 7h7M8.5 10h4.5" />
        <path d="m5.5 17.5 4-4 3 3 2-2 4 4" />
      </>
    ),
  },
  a4: {
    path: (
      <>
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M14 3v4h4" />
        <path d="M9 11h6M9 14h6M9 17h4" />
      </>
    ),
  },
  web: {
    path: (
      <>
        <rect x="2.5" y="5" width="19" height="14" rx="1.5" />
        <path d="M2.5 8.5h19" />
        <path d="M6 12.5h6M6 15.5h4" />
      </>
    ),
  },
  sns: {
    path: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="4.5" />
        <circle cx="12" cy="12" r="3.5" />
        <path d="M16.5 7.5h.01" />
      </>
    ),
  },
  blogphoto: {
    path: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="1.5" />
        <circle cx="8.5" cy="10" r="1.5" />
        <path d="m21 15.5-5-5-9 8.5" />
      </>
    ),
  },
  cards: {
    path: (
      <>
        <rect x="8" y="3" width="13" height="13" rx="2" />
        <path d="M4.5 7.5V18a2 2 0 0 0 2 2H17" />
      </>
    ),
  },
};

/** 마우스로 올려 볼 수 있는 화면인가 (휴대폰 · 태블릿은 누르면 아래 판) */
function canHover(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches
  );
}

/**
 * 만들기 첫 화면 상품 아이콘 한 줄 (P-020 A, 대표 문서 1·2, 젠스파크 홈 아이콘 줄 짜임).
 * PC = 마우스를 올리면 아래에 업종별 실제 결과물 카드(GoodsPreview), 누르면 그 상품으로. 휴대폰 = 누르면 그 상품으로 + 아래 판에 같은 카드(onPreview).
 * 이름은 한 줄 (휴대폰은 짧은 이름). 준비 중 · 잠금은 아이콘 칸 위 작은 표시 — 준비 중은 누를 수 없고, 잠긴 상품은 미리보기만 (고르지 않음).
 */
export function GoodsRow({
  goods,
  chosen,
  industry,
  personal = false,
  onPick,
  onPreview,
}: {
  goods: readonly RowGood[];
  chosen: string;
  industry: IndustryId | "";
  /** 개인 탭: 맞는 견본이 없어 미리보기 카드 없이 고르기만 (P-028) */ personal?: boolean;
  onPick: (id: string) => void;
  onPreview: (id: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const shown = goods.find((g) => g.id === hover);
  return (
    <div className="relative" onMouseLeave={() => setHover(null)}>
      <ul
        className={
          goods.length > 5
            ? "mx-auto grid w-fit grid-cols-3 gap-x-8 gap-y-4 sm:flex sm:justify-center sm:gap-3"
            : "flex justify-center gap-1 sm:gap-3"
        }
        role="group"
        aria-label="만들 것"
      >
        {goods.map((g) => {
          const on = chosen === g.id || (g.id === "sns" && chosen === "sns45");
          const off = g.soon || Boolean(g.lock);
          const icon = ICONS[g.id] ?? ICONS.a2;
          return (
            <li key={g.id} className="w-16 sm:w-auto sm:min-w-20">
              <button
                type="button"
                aria-pressed={on}
                aria-disabled={g.soon || undefined}
                aria-label={g.soon ? `${g.name} 준비 중` : g.lock ? `${g.name} ${g.lock}` : g.name}
                onMouseEnter={() =>
                  canHover() &&
                  !g.soon &&
                  goodPreviews(g.id, industry, 3, personal).length > 0 &&
                  setHover(g.id)
                }
                onClick={() => {
                  if (g.soon) return;
                  if (!canHover() && goodPreviews(g.id, industry, 3, personal).length > 0)
                    onPreview(g.id);
                  if (!g.lock) onPick(g.id);
                }}
                className={`group flex w-full flex-col items-center gap-2 rounded-btn py-1 ${g.soon ? "cursor-default" : ""}`}
              >
                <span
                  className={`relative flex h-14 w-14 items-center justify-center rounded-card border bg-white transition-colors duration-200 ease-out ${on ? "border-brand-500 ring-1 ring-brand-500" : g.soon ? "border-line-soft" : "border-line-soft group-hover:border-line"}`}
                >
                  <svg
                    width="28"
                    height="28"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={off ? "text-faint" : on ? "text-brand-500" : "text-ink"}
                    aria-hidden
                  >
                    {icon.path}
                  </svg>
                  {(g.soon || g.lock) && (
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-btn border border-line-soft bg-white px-1.5 text-xs leading-5 text-muted">
                      {g.soon ? "준비 중" : g.lock}
                    </span>
                  )}
                </span>
                <span
                  className={`whitespace-nowrap text-center text-sm leading-snug ${on ? "font-semibold text-ink" : off ? "text-muted" : "text-body"}`}
                >
                  <span className="sm:hidden">{g.short ?? g.name}</span>
                  <span className="hidden sm:inline">{g.name}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {/* 올려 본 상품의 결과물 카드: 줄 바로 아래에 떠서 예시 카드를 덮는다 (pt 로 띄워 줄과 카드 사이에서 마우스가 빠지지 않게) */}
      {shown && (
        <div className="absolute left-1/2 top-full z-30 w-[min(30rem,calc(100vw-2.5rem))] -translate-x-1/2 pt-3">
          <div className="step-in rounded-card border border-line-soft bg-white p-4 shadow-float">
            <GoodsPreview id={shown.id} name={shown.name} spec={shown.spec} industry={industry} />
          </div>
        </div>
      )}
    </div>
  );
}

/** 상품 미리보기 카드 안쪽: 이름 · 규격 + 지금 있는 우리 결과물 (업종 그림이 앞, 최대 3장, 웹배너는 넓게 한 장) */
export function GoodsPreview({
  id,
  name,
  spec,
  industry,
  bare = false,
}: {
  id: string;
  name: string;
  spec: string;
  industry: IndustryId | "";
  /** 아래 판처럼 제목이 따로 있으면 이름 없이 규격만 */ bare?: boolean;
}) {
  const imgs = goodPreviews(id, industry);
  const aspect =
    CHAT_GOODS.find((x) => x.id === (id === "sns45" ? "sns" : id))?.aspect ?? "aspect-[3/4]";
  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-2">
        {!bare && <span className="text-base font-semibold text-ink">{name}</span>}
        <span className="text-sm tabular-nums text-muted">{spec}</span>
      </p>
      {imgs.length > 0 && (
        <div className="mt-3 flex items-start justify-center gap-3">
          {imgs.map((src) => (
            <div
              key={src}
              className={`min-w-0 flex-1 overflow-hidden rounded-print bg-subtle ${imgs.length >= 3 ? "max-w-[calc((100%-1.5rem)/3)]" : imgs.length === 2 ? "max-w-[calc((100%-0.75rem)/2)]" : id === "web" ? "" : "max-w-[calc((100%-1.5rem)/3)]"}`}
            >
              {/* 웹배너는 16:9 · 21:9 견본이 섞여 그림 비율 그대로 (16:9 칸에 넣으면 21:9 의 양옆이 잘림, P-028 F) */}
              {/* eslint-disable-next-line @next/next/no-img-element -- 우리 결과물 견본 (가짜 가게) */}
              <img
                src={src}
                alt=""
                loading="lazy"
                decoding="async"
                className={`block w-full ${id === "web" ? "h-auto" : `object-cover ${aspect}`}`}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
