"use client";

import { useEffect, useRef, useState } from "react";
import { PrintObject } from "./story/PrintObject";
import { useInView, useReducedMotion } from "./story/motion";

/**
 * 첫 화면 ② 전후 한 쌍 (2026-11-26 P-012 묶음 4): 사장님이 적는 글 → 그 글로 나온 포스터.
 * DESIGN.md 움직임에서 허락한 하나: 적은 글이 한 줄씩 들어가고 옆 포스터가 나타나는 4초 시연(되풀이).
 * 화면 밖이거나 "움직임 줄이기" 설정이면 멈춘 전후 두 장(글 다 보임 + 포스터 보임).
 * 예시는 지금 엔진으로 그린 가짜 가게 그림(public/create/situations/cafe-order.webp)이고, 적은 글은 그 그림 속 글 그대로.
 */

const LINES = ["오후 세시 카페", "크리스마스 케이크 예약", "12월 20일까지 · 38,000원"];
const POSTER = {
  src: "/create/situations/cafe-order.webp",
  w: 394,
  h: 525,
  alt: "오후 세시 카페 크리스마스 케이크 예약 38,000원 포스터",
};
/** 한 칸 0.5초 × 8칸 = 4초: 0 빈 상자 · 1~3 글 한 줄씩 · 4~7 포스터 (글이 들어가는 동안 포스터는 흐리게 남겨 빈 판이 깜빡이지 않게) */
const TICK_MS = 500;
const TICKS = 8;
const POSTER_AT = LINES.length + 1;

export function BeforeAfter({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  const reduced = useReducedMotion();
  // 처음(서버·첫 그림)은 다 보인 마지막 장면
  const [tick, setTick] = useState(TICKS - 1);
  const playing = visible && !reduced;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % TICKS), TICK_MS);
    return () => window.clearInterval(id);
  }, [playing]);

  const shown = (n: number) => !playing || tick >= n;
  return (
    <div
      ref={ref}
      className={`grid items-center gap-6 rounded-panel bg-subtle p-5 md:grid-cols-[1fr_auto_1fr] md:gap-10 md:p-12 ${className}`}
    >
      {/* 적은 글: 첫 화면 입력 상자와 같은 모양 */}
      <div className="min-h-[148px] rounded-btn border border-line bg-white p-5 md:p-6">
        {LINES.map((l, i) => (
          <p
            key={l}
            className={`text-base leading-relaxed text-ink transition-opacity duration-300 ease-out md:text-lg ${i === 0 ? "font-semibold" : ""} ${shown(i + 1) ? "opacity-100" : "opacity-0"}`}
          >
            {l}
          </p>
        ))}
      </div>
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mx-auto rotate-90 text-muted md:rotate-0"
        aria-hidden
      >
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
      <div
        className={`mx-auto w-[70%] max-w-[300px] transition-[opacity,transform] duration-300 ease-out ${shown(POSTER_AT) ? "translate-y-0 opacity-100" : "translate-y-2 opacity-25"}`}
      >
        <PrintObject out={POSTER} />
      </div>
    </div>
  );
}
