import type { CSSProperties } from "react";
import { cardCaption, cardShape } from "@/lib/showcase/kinds";
import type { ShowcaseCard } from "@/lib/showcase/store";

/**
 * 첫 화면 히어로 아래 예시 띠 (2026-11-17 사용자 지시: 캠펭 배너 페이지처럼 레퍼런스가 "주르르" 흐르는 형식, 원리만 참고).
 * 카드 = PROMO 로 만든 결과물 그림 (배너·포스터·전단·카드뉴스). 관리자가 /admin/showcase 에서 올리고 고른다.
 * 그림은 자르지 않는다: 세로형(X배너·포스터·카드뉴스)은 높이를 맞추고 너비가 비율대로, 가로형(현수막)은 너비를 맞춘다.
 * 오른쪽 → 왼쪽으로 끝없이 흐름 (같은 줄을 두 번 이어 붙이고 절반만큼 옮김), 마우스를 올려도 계속 흐르고 키보드로 들어가면 멈춤,
 * "움직임 줄이기" 설정이면 멈춘 채 손으로 넘김 (globals.css .showcase-*). 예시가 없으면 아무것도 그리지 않는다.
 */

/** 띠가 화면보다 짧으면 끊겨 보이므로 이 장수가 될 때까지 되풀이한다 */
const MIN_CARDS = 8;
/** 카드 한 장이 지나가는 시간 (초) */
const SECONDS_PER_CARD = 6;

export function ShowcaseStrip({ cards, tone = "dark" }: { cards: ShowcaseCard[]; tone?: "dark" | "light" }) {
  if (cards.length === 0) return null;
  const base: ShowcaseCard[] = [];
  while (base.length < MIN_CARDS) base.push(...cards);
  const style = { "--showcase-duration": `${base.length * SECONDS_PER_CARD}s` } as CSSProperties;
  return (
    <div className="showcase-strip -mx-5 mt-16 overflow-hidden md:mt-24" role="region" aria-label="PROMO로 만든 홍보물 예시">
      <ul className="showcase-track flex w-max items-center gap-4 pr-4" style={style}>
        {[...base, ...base].map((c, i) => {
          // 처음 한 바퀴(예시 원본) 뒤는 되풀이: 화면 읽기에서 빼고, 움직임 줄이기 때는 숨김
          const dup = i >= cards.length;
          const caption = cardCaption(c.label, c.industry);
          const size = cardShape(c.w, c.h) === "wide" ? "h-auto w-80 md:w-[28rem]" : "h-72 w-auto md:h-96";
          return (
            <li key={`${c.id}-${i}`} aria-hidden={dup || undefined} className={`shrink-0${dup ? " showcase-dup" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Storage 공개 그림, 카드 크기로 줄여 저장됨 */}
              <img
                src={c.imageUrl}
                alt={dup ? "" : `${[c.industry, c.label].filter(Boolean).join(" ")} 예시`}
                width={c.w}
                height={c.h}
                loading="lazy"
                decoding="async"
                style={{ aspectRatio: `${c.w} / ${c.h}` }}
                className={`${size} max-w-none rounded-card bg-white/5 object-cover`}
              />
              {caption && <p className={`mt-3 text-xs ${tone === "light" ? "text-muted" : "text-white/60"}`}>{caption}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
