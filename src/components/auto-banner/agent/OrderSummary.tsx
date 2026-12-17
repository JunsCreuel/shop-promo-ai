"use client";

import { INDUSTRIES, INDUSTRY_TILES, type Brief } from "../brief";
import { LOOK_INFO } from "../fullEngine";
import { situationById } from "../situations";
import { goodLabel } from "./goods";
import { webEventById } from "../webEvents";
import { WEB_KEYS, isWebGoods } from "./webFlow";

/**
 * 결과 작업 화면 왼쪽 "적은 내용" (P-020 B, 대표 문서 3 "왼쪽 작은 설정 · 가운데 큰 시안"): 대화에서 답한 것을 줄로만 보여 준다.
 * 고치기는 위 "내용 고치기"(대화로 돌아가 말풍선을 눌러 고침). 빈 칸은 줄을 빼고, 글은 그대로 (지어 넣지 않음).
 */
export function OrderSummary({ brief, shopName, size, personal }: { brief: Brief; shopName: string; size: string; personal: boolean }) {
  const sit = situationById(brief.situation);
  const industry = INDUSTRY_TILES.find((i) => !i.later && (i.members as readonly string[]).includes(brief.industry))?.label ?? INDUSTRIES.find((i) => i.id === brief.industry)?.label ?? "";
  // 웹배너는 업종 · 홍보 대신 파는 상품 · 이벤트 (P-028 C)
  const web = isWebGoods(size);
  const rows: [string, string][] = (
    [
      ["알릴 내용", brief.content.trim()],
      ...(web
        ? ([
            ["파는 상품", (brief.extra[WEB_KEYS.item] ?? "").trim()],
            ["이벤트", webEventById(brief.situation)?.label ?? ""],
          ] as [string, string][])
        : ([[personal ? "" : "업종 · 홍보", personal ? "" : [industry, sit?.label].filter(Boolean).join(" · ")]] as [string, string][])),
      [personal ? "이름" : "가게 이름", shopName.trim()],
      ["상품", goodLabel(size, personal)],
      ["디자인 요청", brief.wish],
      ["디자인", brief.looks.length ? brief.looks.map((l) => LOOK_INFO[l].name).join(" · ") : "추천 디자인"],
    ] as [string, string][]
  ).filter(([k, v]) => k && v);
  return (
    <section aria-label="적은 내용" className="rounded-card border border-line-soft bg-white px-4 py-5 sm:px-5">
      <dl className="space-y-4">
        {rows.map(([k, v]) => (
          <div key={k} className={k === "알릴 내용" ? "border-b border-line-soft pb-4" : "grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-3"}>
            <dt className="text-sm text-muted">{k}</dt>
            <dd className={`min-w-0 whitespace-pre-line break-words text-ink ${k === "알릴 내용" ? "mt-1.5 text-lg font-bold leading-snug" : "text-base leading-relaxed"}`}>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
