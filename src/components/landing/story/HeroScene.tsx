import type { ReactNode } from "react";
import { PrintObject } from "./PrintObject";
import { OUT } from "./outputs";

/**
 * 첫 화면: 가운데 큰 제목 → 입구 (서버가 그려 children 으로 받음) → 아래 결과물 쇼케이스.
 * 쇼케이스 = 큰 칸 하나 + 작은 칸 둘 (휴대폰 = 큰 칸 위 · 작은 칸 둘 나란히, PC = 왼쪽 큰 칸 · 오른쪽 작은 칸 둘).
 * 칸 = 결과물 무대(subtle · rounded-panel) 위에 포스터를 자르지 않고 원래 비율로(rounded-print · shadow-object), 왼쪽 위 업종 꼬리표.
 * 예전(2026-11-26 P-012 묶음 4) 옆으로 넘기는 결과물 줄 → 쇼케이스 칸 (DESIGN.md 결과물 무대 · 첫 화면 쇼케이스).
 */

// 모두 지금 엔진 결과물 (가짜 가게). 첫 칸 = 큰 칸
const SHOW = [
  { out: OUT.cafeCover, tag: "카페" },
  { out: OUT.foodSticker, tag: "음식점" },
  { out: OUT.fitnessList, tag: "헬스·필라테스" },
];

/** after = 쇼케이스 아래 작은 줄 (누적 생성 숫자) */
export function HeroScene({ children, after }: { children: ReactNode; after?: ReactNode }) {
  return (
    <section className="pt-12 md:pt-20">
      <div className="mx-auto max-w-[1120px] px-5 text-center">{children}</div>
      <ul
        aria-label="만든 홍보물 예시"
        className="mx-auto mt-10 grid max-w-[1120px] grid-cols-2 gap-2.5 px-2.5 md:mt-16 md:grid-cols-[3fr_2fr] md:grid-rows-2 md:gap-4 md:px-5"
      >
        {SHOW.map(({ out, tag }, i) => (
          <li
            key={out.src}
            className={`relative flex items-center justify-center rounded-panel bg-subtle ${i === 0 ? "col-span-2 px-[18%] py-8 md:col-span-1 md:row-span-2 md:px-[24%] md:py-12" : "px-[14%] py-6 md:px-[33%] md:py-8"}`}
          >
            <span className="absolute left-3 top-3 z-10 rounded-btn bg-white px-2.5 py-1 text-xs font-semibold text-ink md:left-4 md:top-4 md:text-sm">
              {tag}
            </span>
            <PrintObject out={out} eager={i === 0} className="w-full" />
          </li>
        ))}
      </ul>
      {after && <div className="mx-auto mt-6 max-w-[1120px] px-5 text-center">{after}</div>}
    </section>
  );
}
