import type { CSSProperties } from "react";
import type { ShowcaseCard } from "@/lib/showcase/store";

/**
 * 첫 화면 히어로 아래 예시 띠 (2026-11-17 사용자 지시: 캠펭 배너 페이지처럼 레퍼런스가 "주르르" 흐르는 형식, 원리만 참고).
 * 카드 = PROMO 가 만든 세트 (마무리된 피드 이미지 + 인스타 피드 첫 줄 + 네이버 예약 상품명). 관리자가 /admin/showcase 에서 고른다.
 * 오른쪽 → 왼쪽으로 끝없이 흐름 (같은 줄을 두 번 이어 붙이고 절반만큼 옮김), 마우스를 올리거나 키보드로 들어가면 멈춤,
 * "움직임 줄이기" 설정이면 멈춘 채 손으로 넘김 (globals.css .showcase-*). 예시가 없으면 아무것도 그리지 않는다.
 */

/** 띠가 화면보다 짧으면 끊겨 보이므로 이 장수가 될 때까지 되풀이한다 */
const MIN_CARDS = 8;
/** 카드 한 장이 지나가는 시간 (초) */
const SECONDS_PER_CARD = 6;

export function ShowcaseStrip({ cards }: { cards: ShowcaseCard[] }) {
  if (cards.length === 0) return null;
  const base: ShowcaseCard[] = [];
  while (base.length < MIN_CARDS) base.push(...cards);
  const style = { "--showcase-duration": `${base.length * SECONDS_PER_CARD}s` } as CSSProperties;
  return (
    <div className="showcase-strip -mx-5 mt-16 overflow-hidden md:mt-24" role="region" aria-label="PROMO가 만든 세트 예시">
      <ul className="showcase-track flex w-max gap-4 pr-4" style={style}>
        {[...base, ...base].map((c, i) => {
          // 처음 한 바퀴(예시 원본) 뒤는 되풀이: 화면 읽기에서 빼고, 움직임 줄이기 때는 숨김
          const dup = i >= cards.length;
          return (
            <li key={`${c.id}-${i}`} aria-hidden={dup || undefined} className={`w-56 shrink-0 overflow-hidden rounded-card bg-white md:w-64${dup ? " showcase-dup" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Storage 공개 그림, 카드 크기로 줄여 저장됨 */}
              <img src={c.imageUrl} alt={dup ? "" : `${c.storeName} 인스타 피드 이미지`} width={720} height={900} loading="lazy" decoding="async" className="aspect-[4/5] w-full object-cover" />
              <div className="p-4">
                <p className="text-xs text-muted">인스타 피드</p>
                <p className="mt-1 line-clamp-2 h-12 text-sm leading-6 text-ink">{c.caption}</p>
                {c.productName && (
                  <>
                    <p className="mt-3 text-xs text-muted">네이버 예약</p>
                    <p className="mt-1 truncate text-sm font-medium text-ink">{c.productName}</p>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
