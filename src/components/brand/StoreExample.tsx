"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * 본사 소개 첫 면 예시: 본사 시안 한 장 → 매장 칩을 누르면 그 매장판으로.
 * 매장판 그림 = 관리자 "매장판 만들기"와 같은 코드(lib/auto/storeStrip.tsx)로 견본 시안에 가짜 매장 정보를 붙인 것 (그림 비용 0원).
 */
const SHOTS = [
  {
    id: "hq",
    label: "본사 시안",
    src: "/create/looks/food/diner.webp",
    alt: "패티앤번 신메뉴 더블 치즈버거 8,900원 본사 시안",
  },
  {
    id: "seomyeon",
    label: "서면점",
    src: "/brand/store-seomyeon.webp",
    alt: "같은 시안 아래에 패티앤번 서면점 전화 · 주소 띠를 붙인 매장판",
  },
  {
    id: "jangyu",
    label: "장유점",
    src: "/brand/store-jangyu.webp",
    alt: "같은 시안 아래에 패티앤번 장유점 전화 · 주소 띠를 붙인 매장판",
  },
  {
    id: "haeundae",
    label: "해운대점",
    src: "/brand/store-haeundae.webp",
    alt: "같은 시안 아래에 패티앤번 해운대점 전화 · 주소 띠를 붙인 매장판",
  },
] as const;

export function StoreExample() {
  const [on, setOn] = useState<string>("seomyeon");
  const shot = SHOTS.find((s) => s.id === on) ?? SHOTS[0];
  return (
    <div className="rounded-panel bg-subtle px-4 pb-6 pt-5 md:px-8 md:pb-8 md:pt-7">
      <div role="group" aria-label="매장 고르기" className="flex flex-wrap justify-center gap-2">
        {SHOTS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === on}
            onClick={() => setOn(s.id)}
            className={`press inline-flex h-11 items-center rounded-full border px-4 text-sm font-semibold ${
              s.id === on
                ? "border-ink bg-ink text-white"
                : "border-line bg-white text-ink hover:border-ink"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="mx-auto mt-5 w-[250px] md:w-[300px]">
        <Image
          key={shot.src}
          src={shot.src}
          alt={shot.alt}
          width={504}
          height={672}
          priority
          className="h-auto w-full rounded-print shadow-object"
        />
      </div>
      <ol
        aria-label="진행"
        className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm font-semibold text-body"
      >
        {["제작 요청", "시안 확인", "매장판 전달"].map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            {i > 0 && (
              <svg
                width="14"
                height="14"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-muted"
                aria-hidden
              >
                <path d="M7 4l6 6-6 6" />
              </svg>
            )}
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}
