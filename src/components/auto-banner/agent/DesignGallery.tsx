"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Brief, IndustryId } from "../brief";
import { briefLooks, type CustomerLook } from "../fullEngine";
import { situationById } from "../situations";
import { designHref } from "@/components/layout/designHref";
import { LookGrid, nextLooks } from "./LookGrid";
import {
  GOODS_TAB_NAME,
  anyChoices,
  cardTitle,
  galleryTabs,
  goodsTab,
  shopChoices,
  suggestionFor,
  tabCards,
  type GalleryCard,
  type GalleryGoods,
  type GalleryTab,
} from "./gallery";
import { WEB_KEYS, eventSafe, isWebGoods, webChoices, webLooks } from "./webFlow";
import { webPlaceById } from "../webPlaces";

/**
 * 디자인 갤러리 (P-028 E, 2026-12-01 대표 Genspark Design 갤러리 캡처 "이런 식으로 세분화되어져 있잖아"): PC 오른쪽 판 · 휴대폰 아래 판이 같이 쓴다.
 * 위 갈래 탭(내 디자인 · 추천 · 포스터 · 전단지 · 웹배너 · 인스타 피드) → 큰 카드(그림 + 작은 갈래 이름 + 쓰임 제목) → 견본 없는 디자인은 뒤에 작은 짜임 그림.
 * 카드를 누르면 그 디자인을 고르고(2개까지, 다른 상품 탭이면 상품도 바꿈), 업종 · 홍보를 아직 안 정했으면 "이 홍보로 만들까요?"를 한 번 묻는다.
 * 데이터 = gallery.ts. 친절한 안내 문장 없음.
 */
type Mine = { id: string; title: string; sizeId: string; mode: string; thumb: string | null };
let mineCache: Promise<Mine[]> | null = null;
/** 내 디자인 (로그인 전이면 빈 목록 — 탭을 숨김). 한 화면에서 한 번만 부른다 */
function loadMine(): Promise<Mine[]> {
  mineCache ??= fetch("/api/designs")
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { designs?: Mine[] } | null) =>
      (d?.designs ?? [])
        .filter((x) => x.thumb && x.mode !== "cards" && x.mode !== "blog")
        .slice(0, 12),
    )
    .catch(() => []);
  return mineCache;
}

const TAB_NAME: Readonly<Record<GalleryTab, string>> = {
  mine: "내 디자인",
  rec: "추천",
  ...GOODS_TAB_NAME,
};
const CARD_ASPECT: Readonly<Record<GalleryGoods, string>> = {
  a2: "aspect-[3/4]",
  a4: "aspect-[3/4]",
  sns: "aspect-square",
  web: "aspect-video",
};

export type Suggestion = { industry?: IndustryId; situation: string };

export function DesignGallery({
  brief,
  size,
  personal,
  maxLooks,
  locked,
  onBrief,
  onGoods,
  onSuggest,
  wide = false,
  photo = false,
}: {
  brief: Brief;
  size: string;
  personal: boolean;
  maxLooks: number;
  /** 이 요금제에서 못 고르는 상품 (탭을 숨김) */
  locked: (id: GalleryGoods) => boolean;
  onBrief: (patch: Partial<Brief>) => void;
  /** 다른 상품 탭의 카드를 고르면 그 상품으로 */
  onGoods: (id: GalleryGoods) => void;
  /** "이 홍보로 만들까요?" → 좋아요 */
  onSuggest: (s: Suggestion) => void;
  /** PC 오른쪽 판 (넓으면 3칸) */
  wide?: boolean;
  /** 사장님 상품 사진을 넣었나 (웹배너 양쪽 글 + 가운데 상품을 앞으로, P-032 ②) */
  photo?: boolean;
}) {
  const [tab, setTab] = useState<GalleryTab>("rec");
  const [mine, setMine] = useState<Mine[]>([]);
  // 같은 디자인(기법) 카드가 여러 장일 때 누른 그 카드만 고른 표시 (업종을 안 골랐을 때 음식점 · 카페 · 헬스 풀 사진이 함께 켜지지 않게)
  const [pickedSrc, setPickedSrc] = useState<Partial<Record<CustomerLook, string>>>({});
  const [lastCard, setLastCard] = useState<GalleryCard | null>(null);
  useEffect(() => {
    let alive = true;
    void loadMine().then((m) => alive && setMine(m));
    return () => {
      alive = false;
    };
  }, []);

  const place = brief.extra[WEB_KEYS.place];
  const industry = isWebGoods(size) ? "" : brief.industry;
  const safe = { personal, situation: brief.situation };
  const choicesFor = (g: GalleryGoods, ind: IndustryId | "" = industry): CustomerLook[] =>
    g === "web" ? webChoices(place, photo) : eventSafe(shopChoices(g, ind), safe);
  const current = goodsTab(size);
  const sit = situationById(brief.situation);
  const autoLooks = isWebGoods(size)
    ? webLooks([], maxLooks, brief.situation, place, brief.extra[WEB_KEYS.item], photo)
    : eventSafe(briefLooks([], maxLooks, industry, sit, size), safe);
  const tabs = galleryTabs({ personal, mine: mine.length > 0, locked });
  const active: GalleryTab = tabs.includes(tab) ? tab : "rec";
  const ctx = {
    size,
    industry,
    situation: brief.situation,
    personal,
    choicesFor,
    autoLooks,
    webDraw: webPlaceById(place)?.draw,
  };
  const view = active === "mine" ? null : tabCards(active, ctx);
  const tabGoods: GalleryGoods | null =
    active === "mine" ? null : active === "rec" ? current : active;
  // 업종을 안 골랐으면 열린 업종 어디서든 고를 수 있는 디자인으로 센다 (음식점 견본 카드를 고른 것이 보이게 — 업종을 정하면 입력창 칩도 그 업종으로 거름)
  const chosenFor = (g: GalleryGoods) =>
    brief.looks.filter((l) =>
      (g === "web"
        ? webChoices(place)
        : eventSafe(industry ? shopChoices(g, industry) : anyChoices(g), safe)
      ).includes(l),
    );

  /** 디자인 고르기 (다른 상품이면 상품도 바꾸고, 그 상품에서 고를 수 있는 것만 센다) */
  /** 고르면 true (이미 고른 것을 다시 누르면 빼고 false) */
  function pickLook(g: GalleryGoods, look: CustomerLook, src?: string): boolean {
    if (g !== current) onGoods(g);
    const next = nextLooks(chosenFor(g), look, maxLooks);
    onBrief({ looks: next });
    setPickedSrc((v) => ({ ...v, [look]: next.includes(look) ? src : undefined }));
    return next.includes(look);
  }
  function pickCard(card: GalleryCard) {
    // 홍보 제안은 고를 때만 (고른 것을 빼는 누름에는 묻지 않음)
    if (card.look) setLastCard(pickLook(card.goods, card.look, card.src) ? card : null);
    else {
      setLastCard(card);
      if (card.goods !== current) onGoods(card.goods);
    }
  }
  const suggestion = lastCard
    ? suggestionFor(lastCard, { industry: brief.industry, situation: brief.situation, personal })
    : null;
  const cardOn = (card: GalleryCard) => {
    if (card.goods !== current) return false;
    if (!card.look) return lastCard?.src === card.src;
    if (!chosenFor(card.goods).includes(card.look)) return false;
    const src = pickedSrc[card.look];
    return src ? src === card.src : !brief.industry || card.industry === brief.industry;
  };

  return (
    <div>
      {/* 갈래 탭 + 홍보 제안: 판을 내려도 위에 붙어 있음 */}
      <div className="sticky top-0 z-10 -mx-1 bg-white px-1 pb-4 pt-1">
        <div
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
          role="tablist"
          aria-label="디자인 갈래"
        >
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={active === t}
              onClick={() => setTab(t)}
              className={`press inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold ${active === t ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-body hover:border-ink"}`}
            >
              {TAB_NAME[t]}
            </button>
          ))}
        </div>
        {suggestion && lastCard && (
          <div
            className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border border-line-soft bg-white px-4 py-3"
            role="status"
          >
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-semibold text-ink">이 홍보로 제작을 원하시나요?</span>{" "}
              <span className="text-muted">{cardTitle(lastCard)}</span>
            </p>
            <div className="flex gap-2">
              <Chip
                onClick={() => {
                  onSuggest(suggestion);
                  setLastCard(null);
                }}
              >
                좋아요
              </Chip>
              <Chip onClick={() => setLastCard(null)}>그대로</Chip>
            </div>
          </div>
        )}
      </div>

      {active === "mine" ? (
        <ul
          className={`grid grid-cols-2 gap-x-4 gap-y-6 ${wide ? "2xl:grid-cols-3" : ""}`}
          aria-label="내 디자인"
        >
          {mine.map((d) => {
            const g = goodsTab(d.sizeId);
            return (
              <li key={d.id}>
                <a href={designHref(d)} className="group block min-w-0">
                  <span className="block overflow-hidden rounded-print bg-subtle ring-1 ring-line-soft group-hover:ring-ink">
                    {/* eslint-disable-next-line @next/next/no-img-element -- 내 디자인 작은 그림 */}
                    <img
                      src={d.thumb ?? ""}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className={`block w-full object-contain ${g ? CARD_ASPECT[g] : "aspect-[3/4]"}`}
                    />
                  </span>
                  <CardText kind={g ? GOODS_TAB_NAME[g] : ""} title={d.title} />
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        view &&
        tabGoods && (
          <>
            {view.cards.length > 0 && (
              <ul
                className={`grid grid-cols-2 gap-x-4 gap-y-6 ${wide ? "2xl:grid-cols-3" : ""}`}
                aria-label={TAB_NAME[active]}
              >
                {view.cards.map((card) => {
                  const on = cardOn(card);
                  return (
                    <li key={`${card.goods}:${card.src}`}>
                      <button
                        type="button"
                        onClick={() => pickCard(card)}
                        aria-pressed={on}
                        className="group block w-full min-w-0 text-left"
                      >
                        <span
                          className={`relative block overflow-hidden rounded-print bg-white ${on ? "ring-2 ring-brand-500 ring-offset-2" : "ring-1 ring-line-soft group-hover:ring-ink"}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 견본 (가짜 가게) */}
                          <img
                            src={card.src}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className={`block w-full object-cover ${card.ratio === "4:5" ? "aspect-[4/5]" : card.ratio === "21:9" ? "aspect-[21/9]" : card.ratio === "16:7" ? "aspect-[16/7]" : CARD_ASPECT[card.goods]}`}
                          />
                          {on && <Check />}
                        </span>
                        <CardText kind={GOODS_TAB_NAME[card.goods]} title={cardTitle(card)} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {/* 견본 그림이 없는 디자인 = 짜임 그림, 뒤에 작게 (P-028 D) */}
            {view.sketches.length > 0 && (
              <div className={view.cards.length ? "mt-8" : ""}>
                <LookGrid
                  looks={view.sketches}
                  chosen={chosenFor(tabGoods)}
                  industry=""
                  size={tabGoods}
                  personal
                  onToggle={(l) => pickLook(tabGoods, l)}
                  label="짜임"
                  className={wide ? "grid-cols-3 2xl:grid-cols-4" : "grid-cols-3"}
                />
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}

/** 카드 아래 글: 작은 갈래 이름 + 쓰임 제목 (기법 이름은 쓰지 않음) */
function CardText({ kind, title }: { kind: string; title: string }) {
  return (
    <span className="mt-2 block min-w-0">
      {kind && <span className="block text-xs text-muted">{kind}</span>}
      <span className="block truncate text-sm font-semibold text-ink">{title}</span>
    </span>
  );
}

function Chip({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press inline-flex h-10 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-body hover:border-ink"
    >
      {children}
    </button>
  );
}

function Check() {
  return (
    <span
      className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-white"
      aria-hidden
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}
