import type { ReactNode } from "react";
import { PrintObject } from "./PrintObject";
import { OUT } from "./outputs";

/**
 * 첫 화면 (2026-11-26 P-012 묶음 4, 대표 결정 "아임웹식 가운데" — docs/design/ux-review-2026-11-26/imweb.md):
 * 가운데 큰 제목 → 큰 입력 상자 (서버가 그려 children 으로 받음) → 아래 결과물 줄.
 * 결과물은 종이 처리(rounded-print · shadow-object) · 기울이지 않음 (DESIGN.md 결과물 무대).
 * 휴대폰 = 한 장 75% + 다음 장이 옆에 살짝 (손가락으로 넘김), PC = 가운데 한 장 크게 + 양옆 한 장씩.
 * 예전(2026-11-17) 회전목마 · 마우스 기울이기 · 흐린 배경 · 반짝임은 장식 움직임이라 뺐다 (DESIGN.md 움직임).
 */

// 앞 장 = 휴대폰 첫 장 · PC 가운데 큰 장. 모두 지금 엔진 결과물 (가짜 가게)
const CARDS = [OUT.foodSticker, OUT.cafeCover, OUT.fitnessList];
const PC_PLACE = ["md:order-2 md:w-[340px]", "md:order-1 md:w-[260px]", "md:order-3 md:w-[260px]"];

/** after = 결과물 줄 아래 작은 줄 (누적 생성 숫자 — 첫 화면 가운데는 포스터가 차지) */
export function HeroScene({ children, after }: { children: ReactNode; after?: ReactNode }) {
  return (
    <section className="pt-12 md:pb-24 md:pt-20">
      <div className="mx-auto max-w-[1120px] px-5 text-center">{children}</div>
      {/* 아래 여백(pb-16): 옆으로 넘기는 줄은 세로도 잘라서, 길게 퍼지는 그림자가 잘리지 않게 */}
      <ul
        aria-label="만든 홍보물 예시"
        className="mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-[12.5%] pb-16 [scrollbar-width:none] md:mt-16 md:items-end md:justify-center md:gap-8 md:overflow-visible md:px-5 md:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        {CARDS.map((out, i) => (
          <li key={out.src} className={`w-[75%] shrink-0 snap-center ${PC_PLACE[i]}`}>
            <PrintObject out={out} eager={i === 0} />
          </li>
        ))}
      </ul>
      {after && <div className="mx-auto -mt-10 max-w-[1120px] px-5 text-center md:mt-8">{after}</div>}
    </section>
  );
}
