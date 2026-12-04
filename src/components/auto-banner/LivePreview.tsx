"use client";

import { fitDraft } from "./productRules";
import { useEffect, useMemo, useState } from "react";
import { draftImage } from "@/components/admin/draftCanvas";
import { draftTexts, type DraftInput } from "@/components/admin/fullDraft";
import { briefSituationText, ownCopy, type Brief } from "./brief";
import { draftFrom, FULL_SIZE_ASPECT, isFullSize, LOOK_INFO, lookImage, paletteFor, type CustomerLook } from "./fullEngine";
import { SIZE_SHORT, type Purpose, type ShopInput } from "./options";

/**
 * 만들기 화면 오른쪽 실시간 미리보기 (2026-11-19 사용자 선택 "왼쪽 주문서 + 오른쪽 실시간 미리보기": 작업 화면이 첫 화면보다 단조롭다는 지적).
 * 넓은 화면(xl 이상)에서만 보인다. 포스터·SNS 피드는 적는 대로 밑그림이 바로 바뀌고(종이처럼), 아래에 그려질 디자인 레퍼런스와 만들기 버튼.
 * 자동 생성이면 제목 자리에 알릴 내용 첫 줄을 임시로 넣는다 (실제 제목은 만들 때 분석이 씀).
 */
const SIZE_IMAGE: Record<string, string> = {
  a4: "/create/looks/food/bleed.webp",
  xbanner: "/create/goods/xbanner-flower.webp",
  banner3000: "/create/goods/banner-nail.webp",
  cards: "/create/goods/cards-chicken.webp",
};
/**
 * 고른 업종의 상품 예시 (상품 칸 그림과 같은 것). 2026-11-24 사용자 "미리보기에 맞지 않는 사진":
 * 전단지 미리보기가 어느 업종이든 국밥 포스터였음.
 */
const SIZE_IMAGE_FOR: Partial<Record<string, Partial<Record<string, string>>>> = {
  a4: { food: "/create/situations/food-sale.webp", cafe: "/create/situations/cafe-order.webp", fitness: "/create/looks/fitness/promoband.webp", skin: "/create/looks/skin/estprice.webp" },
};
const sizeImage = (size: string, industry: string) => SIZE_IMAGE_FOR[size]?.[industry] ?? SIZE_IMAGE[size];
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

export function LivePreview(p: { size: string; brief: Brief; shop: ShopInput; purpose: Purpose; looks: CustomerLook[]; /** 만들기로 무엇이 한 번 줄어드는지 ("새 홍보물 1건 사용"). null = 1단계(다음은 쓰지 않음) · 관리자 */ useLabel: string | null; busy: boolean; /** 만들기를 누르기 전에 잠금 (무료 체험을 다 씀) */ locked?: boolean; /** 다음 · 만들기 (2026-11-25 3단계) */ label?: string; /** 없으면 만들기 버튼 없음 — 대화형 만들기(P-019)는 입력창의 만들기 하나 (주황 버튼은 한 화면에 하나) */ onSubmit?: () => void }) {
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

  // 예시 그림이 있는 디자인만 (2026-11-25 컨설팅: 예시가 없는 디자인은 회색 자리표시가 보였음)
  const unique = [...new Set(p.looks)].filter((id) => lookImage(id, p.brief.industry));
  // 미리보기 = 먼저 그려질 디자인 2개를 반씩 (2026-11-24 사용자 "디자인을 2가지 고르게 했으면 미리보기도 2분할로, 하나만 뜨는 게 이상해").
  // 예시 그림은 모두 세로 포스터라, 가로(16:9)·세로 긴(9:16) 온라인 크기에서는 적은 내용으로 그린 밑그림 하나 + 아래 디자인 2개 (P-031)
  // 고른 비율로 잘라 보여 준다 (2026-11-25 컨설팅: 인스타 1:1 을 골라도 세로 포스터로 보였음). 예시가 하나도 없으면 밑그림
  const posterShaped = (aspect === "3:4" || aspect === "4:5" || aspect === "1:1") && unique.length > 0;
  const texts = draft ? draftTexts(draft).filter((t) => t !== TITLE_HOLDER) : [];
  const lookFigure = (id: CustomerLook, cls: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 디자인 예시 (가짜 가게)
    <img src={lookImage(id, p.brief.industry) ?? ""} alt={`${LOOK_INFO[id].name} 예시`} className={`block w-full object-cover object-top ${cls}`} />
  );
  return (
    <div className="flex min-h-full flex-col gap-6 px-8 py-8">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">미리보기</h2>
        <span className="text-sm text-muted">{SIZE_SHORT[p.size] ?? ""}</span>
      </div>

      {full && posterShaped ? (
        <ul className={`grid gap-3 ${unique.length > 1 ? "grid-cols-2" : "mx-auto w-full max-w-[340px] grid-cols-1"}`}>
          {unique.map((id) => (
            <li key={id}>
              <figure className="overflow-hidden rounded-btn bg-white p-1.5 shadow-object">{lookFigure(id, ASPECT_CLASS[aspect])}</figure>
              <span className="mt-1.5 block truncate text-center text-xs text-muted">{LOOK_INFO[id].name}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className={`relative mx-auto w-full ${aspect === "9:16" ? "max-w-[240px]" : "max-w-[340px]"}`}>
          {full ? (
            <figure className="relative overflow-hidden rounded-btn bg-white p-2 shadow-object">
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element -- 브라우저가 그린 밑그림 (data URL)
                <img src={src} alt="적은 내용으로 만든 미리보기" className={`block w-full ${ASPECT_CLASS[aspect]} object-cover`} />
              ) : (
                <span className={`block w-full ${ASPECT_CLASS[aspect]} animate-pulse bg-subtle`} />
              )}
            </figure>
          ) : (
            sizeImage(p.size, p.brief.industry) && (
              <figure className="mx-auto w-fit overflow-hidden rounded-btn bg-white p-2 shadow-object">
                {/* eslint-disable-next-line @next/next/no-img-element -- 상품 예시 그림 (X배너처럼 긴 그림은 높이에 맞춤) */}
                <img src={sizeImage(p.size, p.brief.industry)} alt="" className="block max-h-[56vh] w-auto max-w-full" />
              </figure>
            )
          )}
        </div>
      )}

      {full && !posterShaped && <p className="-mt-3 text-center text-xs text-muted">{p.brief.copyMode === "own" ? "미리보기" : "미리보기 · 임시 제목"}</p>}

      {/* 적은 내용 중 포스터에 그대로 들어갈 글 (글자 검사가 확인하는 목록과 같음) */}
      {full && posterShaped && texts.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">들어갈 글</p>
          <ul className="space-y-1 rounded-btn border border-line-soft bg-white px-3 py-2.5 text-sm text-body">
            {texts.map((t, i) => (
              <li key={i} className="truncate">
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}

      {full && !posterShaped && unique.length > 0 && (
        <div>
          <p className="mb-3 text-sm font-semibold text-ink">디자인 {unique.length}장</p>
          <ul className="grid grid-cols-2 gap-2">
            {unique.map((id) => (
              <li key={id}>
                <span className="block overflow-hidden rounded-btn shadow-float">{lookFigure(id, "aspect-[4/5]")}</span>
                <span className="mt-1.5 block truncate text-xs text-muted">{LOOK_INFO[id].name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-auto space-y-3 border-t border-line pt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted">{p.shop.name.trim() || "가게 이름"}</span>
          {p.useLabel && <span className="text-sm text-muted">{p.useLabel}</span>}
        </div>
        {p.onSubmit && (
          <button type="button" onClick={p.onSubmit} disabled={p.busy || (p.locked && p.label !== "다음")} className="press h-14 w-full rounded-btn bg-brand-700 text-base font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
            {p.busy ? "만드는 중…" : (p.label ?? "만들기")}
          </button>
        )}
      </div>
    </div>
  );
}
