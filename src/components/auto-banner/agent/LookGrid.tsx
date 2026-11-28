"use client";

import { LOOK_INFO, isWideSize, type CustomerLook } from "../fullEngine";
import { sampleImage } from "./sampleCopy";
import { LookSketch } from "../LookSketch";
import type { IndustryId } from "../brief";

/** 디자인 고르기: 고른 것을 누르면 빼고, 아니면 더한다 (2개를 넘으면 먼저 고른 것이 빠짐 — 처음 그리는 2칸이 그 둘, P-019 6장 질문 2) */
export function nextLooks(looks: readonly CustomerLook[], id: CustomerLook, max: number): CustomerLook[] {
  return looks.includes(id) ? looks.filter((x) => x !== id) : [...looks, id].slice(-max);
}

/**
 * 디자인 견본 격자 (P-019): 휴대폰 아래 판 · PC 오른쪽 디자인 예시 패널이 같이 쓴다.
 * 그림 = 그 업종의 그 기법 견본(우리 결과물, 가짜 가게 — public/create/looks), 없거나 칭찬 줄이 있으면 짜임 그림 (sampleCopy.ts, 대표 결정 ①). 고르면 ink 2px 고리 + 체크.
 */
export function LookGrid({ looks, chosen, industry, size, onToggle, label, className = "grid-cols-2 sm:grid-cols-3" }: { looks: readonly CustomerLook[]; chosen: readonly CustomerLook[]; industry: IndustryId | ""; /** 고른 상품 — 웹 광고배너면 16:9 견본 · 16:9 짜임 그림 */ size?: string; onToggle: (id: CustomerLook) => void; label: string; className?: string }) {
  const wide = isWideSize(size);
  return (
    <div className={`grid gap-3 ${className}`} role="group" aria-label={label}>
      {looks.map((id) => {
        const on = chosen.includes(id);
        const img = sampleImage(id, industry, size);
        return (
          <button key={id} type="button" onClick={() => onToggle(id)} aria-pressed={on} className="group min-w-0 text-left">
            <span className={`relative block overflow-hidden rounded-print bg-white ${on ? "ring-2 ring-brand-500 ring-offset-2" : "ring-1 ring-line-soft group-hover:ring-ink"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 기법 견본 (가짜 가게) */}
              {img ? <img src={img} alt="" width={wide ? 640 : 536} height={wide ? 360 : 665} loading="lazy" decoding="async" className={`block w-full object-cover ${wide ? "aspect-video" : "aspect-[4/5]"}`} /> : <LookSketch look={id} wide={wide} />}
              {on && (
                <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-white" aria-hidden>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </span>
              )}
            </span>
            <span className={`mt-2 block truncate text-sm ${on ? "font-semibold text-ink" : "text-body"}`}>{LOOK_INFO[id].name}</span>
          </button>
        );
      })}
    </div>
  );
}
