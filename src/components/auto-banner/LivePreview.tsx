"use client";

import { fitDraft } from "./productRules";
import { useEffect, useMemo, useState } from "react";
import { draftImage } from "@/components/admin/draftCanvas";
import { draftTexts, type DraftInput } from "@/components/admin/fullDraft";
import { briefSituationText, ownCopy, type Brief } from "./brief";
import { draftFrom, FULL_SIZE_ASPECT, isFullSize, LOOK_INFO, lookImage, paletteFor, situationThumbs, type CustomerLook } from "./fullEngine";
import { LookSketch } from "./LookSketch";
import { SIZE_SHORT, type Purpose, type ShopInput } from "./options";

/**
 * 만들기 화면 오른쪽 실시간 미리보기 (2026-11-19 사용자 선택 "왼쪽 주문서 + 오른쪽 실시간 미리보기": 작업 화면이 첫 화면보다 단조롭다는 지적).
 * 넓은 화면(xl 이상)에서만 보인다. 포스터·SNS 피드는 적는 대로 밑그림이 바로 바뀌고(종이처럼), 아래에 그려질 디자인 레퍼런스와 만들기 버튼.
 * 자동 생성이면 제목 자리에 알릴 내용 첫 줄을 임시로 넣는다 (실제 제목은 만들 때 분석이 씀).
 */
const SIZE_IMAGE: Record<string, string> = {
  a4: "/create/looks/food/studio.webp",
  xbanner: "/create/goods/xbanner-flower.webp",
  banner3000: "/create/goods/banner-nail.webp",
  cards: "/create/goods/cards-hair.webp",
};
const ASPECT_CLASS = { "1:1": "aspect-square", "4:5": "aspect-[4/5]", "3:4": "aspect-[3/4]", "16:9": "aspect-video", "9:16": "aspect-[9/16]" } as const;

/** 아직 제목을 안 적었을 때 밑그림에만 쓰는 자리 글 (들어갈 글 목록에는 안 나옴) */
const TITLE_HOLDER = "큰 제목";

/** 미리보기용 밑그림 글: 직접 넣기면 적은 문구, 자동이면 알릴 내용 첫 줄을 두 줄로 */
function previewDraft(shop: ShopInput, brief: Brief): DraftInput {
  if (brief.copyMode === "own") {
    const c = ownCopy(brief.own);
    return draftFrom(shop, c, c.titles[0] || TITLE_HOLDER, briefSituationText(brief));
  }
  const first = brief.content.split(/[\n.!?]/)[0]?.trim().slice(0, 24) || TITLE_HOLDER;
  const words = first.split(/\s+/);
  let a = "";
  let b = "";
  for (const w of words) {
    if (!b && (a + " " + w).trim().length <= 12) a = (a + " " + w).trim();
    else b = (b + " " + w).trim();
  }
  // 머리글은 고른 상황만 (기본 용도 "시즌 이벤트"는 포스터에 들어가지 않는 말, 2026-11-22 점검)
  return draftFrom(shop, { label: "", tag: "", titles: [], subs: [], points: [] }, [a, b.slice(0, 12)].filter(Boolean).join("\n"), briefSituationText(brief));
}

export function LivePreview(p: { size: string; brief: Brief; shop: ShopInput; purpose: Purpose; looks: CustomerLook[]; cost: number; busy: boolean; onSubmit: () => void }) {
  const full = isFullSize(p.size);
  const draft = useMemo(() => (full ? fitDraft(p.size, previewDraft(p.shop, p.brief), p.brief.industry) : null), [full, p.size, p.shop, p.brief]);
  const aspect = full ? FULL_SIZE_ASPECT[p.size as keyof typeof FULL_SIZE_ASPECT] : "4:5";
  const [src, setSrc] = useState<string | null>(null);
  const key = draft ? JSON.stringify([draft, aspect, p.brief.industry]) : "";

  // 적는 동안 너무 자주 그리지 않게 조금 기다렸다 그린다
  useEffect(() => {
    if (!draft) return;
    let alive = true;
    const t = setTimeout(() => {
      void draftImage(draft, aspect, paletteFor(p.brief.industry), "right")
        .then((url) => alive && setSrc(url))
        .catch(() => null);
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key 가 밑그림 내용 전체
  }, [key]);

  const unique = [...new Set(p.looks)];
  // 미리보기 큰 그림 = 그려질 디자인의 예시 (2026-11-20 사용자 "미리보기에 디자인이 출력되지 않는 오류": 밑그림만 보여 빈 상자처럼 보였음).
  // 고른 상황의 예시 그림 → 첫 디자인의 업종 예시 그림 → 없으면 예전처럼 밑그림. 적은 글은 그 아래 "들어갈 글"로 바로바로.
  // 예시 그림은 모두 세로 포스터라, 가로(16:9)·세로 긴(9:16) 온라인 크기에서는 잘라 넣지 않고 적은 내용으로 그린 밑그림을 보여 준다 (P-031)
  const posterShaped = aspect === "3:4" || aspect === "4:5" || aspect === "1:1";
  const example = !posterShaped ? null : (p.brief.situation && situationThumbs(p.brief.industry).find((t) => t.s.id === p.brief.situation)?.img) || (unique[0] ? lookImage(unique[0], p.brief.industry) : null);
  const texts = draft ? draftTexts(draft).filter((t) => t !== TITLE_HOLDER) : [];
  return (
    <div className="flex min-h-full flex-col gap-6 px-8 py-8">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold text-ink">미리보기</h2>
        <span className="text-sm text-muted">{SIZE_SHORT[p.size] ?? ""}</span>
      </div>

      <div className={`relative mx-auto w-full ${aspect === "9:16" ? "max-w-[240px]" : "max-w-[340px]"}`}>
        {full ? (
          <figure className={`relative overflow-hidden rounded-btn bg-white p-2 shadow-object`}>
            {example ? (
              // eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 디자인 예시 (가짜 가게)
              <img src={example} alt="디자인 예시" className={`block w-full ${ASPECT_CLASS[aspect]} object-cover`} />
            ) : src ? (
              // eslint-disable-next-line @next/next/no-img-element -- 브라우저가 그린 밑그림 (data URL)
              <img src={src} alt="적은 내용으로 만든 미리보기" className={`block w-full ${ASPECT_CLASS[aspect]} object-cover`} />
            ) : (
              <span className={`block w-full ${ASPECT_CLASS[aspect]} animate-pulse bg-subtle`} />
            )}
          </figure>
        ) : (
          SIZE_IMAGE[p.size] && (
            <figure className="mx-auto w-fit overflow-hidden rounded-btn bg-white p-2 shadow-object">
              {/* eslint-disable-next-line @next/next/no-img-element -- 상품 예시 그림 (X배너처럼 긴 그림은 높이에 맞춤) */}
              <img src={SIZE_IMAGE[p.size]} alt="" className="block max-h-[56vh] w-auto max-w-full" />
            </figure>
          )
        )}
      </div>

      {full && <p className="-mt-3 text-center text-xs text-muted">{example ? `디자인 예시${unique[0] ? ` · ${LOOK_INFO[unique[0]].name}` : ""}` : p.brief.copyMode === "own" ? "미리보기" : "미리보기 · 임시 제목"}</p>}

      {/* 적은 내용 중 포스터에 그대로 들어갈 글 (글자 검사가 확인하는 목록과 같음) */}
      {full && example && texts.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-ink">들어갈 글</p>
          <ul className="space-y-1 rounded-btn border border-line-soft bg-white px-3 py-2.5 text-sm text-body">
            {texts.map((t, i) => (
              <li key={i} className="truncate">
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}

      {full && (
        <div>
          <p className="mb-3 text-sm font-medium text-ink">디자인 {p.looks.length}장</p>
          <ul className="grid grid-cols-4 gap-2">
            {unique.map((id) => (
              <li key={id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 기법 레퍼런스 */}
                {lookImage(id, p.brief.industry) ? <img src={lookImage(id, p.brief.industry) ?? ""} alt="" className="block aspect-[4/5] w-full rounded-btn object-cover shadow-float" /> : <span className="block overflow-hidden rounded-btn shadow-float"><LookSketch look={id} /></span>}
                <span className="mt-1.5 block truncate text-xs text-muted">{LOOK_INFO[id].name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto space-y-3 border-t border-line pt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted">{p.shop.name.trim() || "가게 이름"}</span>
          <span className="text-sm text-muted">
            <b className="mr-0.5 text-xl font-bold tabular-nums text-ink">{p.cost}</b>크레딧
          </span>
        </div>
        <button type="button" onClick={p.onSubmit} disabled={p.busy} className="press h-14 w-full rounded-btn bg-brand-700 text-base font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
          {p.busy ? "만드는 중…" : "만들기"}
        </button>
      </div>
    </div>
  );
}
