import "server-only";
import { cache } from "react";
import { getLandingContent, getShopBySlug, getSubscription, listGenerations } from "@/lib/db";
import { validateSlug } from "@/lib/db/slugs";
import { isSubscriptionUsable, type Generation, type LandingContent, type Shop } from "@/lib/types";
import { kstDate } from "@/lib/utils/time";
import { readLandingP2, readP1Output } from "./generationOutputs";
import { buildLandingView, landingSlotsForShop, type LandingView } from "./view";
import type { PublicCopy } from "./publicCopy";
import type { LandingSlotDef } from "./slots";

/**
 * 랜딩 화면·API 가 쓰는 서버 전용 읽기 함수.
 * Firestore 는 src/lib/db 저장소 함수로만 읽는다.
 */

/** 에뮬레이터 Storage 주소도 사진으로 허용 (배포에서는 비어 있음) */
export function extraPhotoOrigins(): string[] {
  const host = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  return host ? [`http://${host}/`] : [];
}

export interface LandingState {
  landing: LandingContent | null;
  slotDefs: LandingSlotDef[];
  view: LandingView;
  publicCopy: PublicCopy;
  today: string;
}

/** 가게 하나의 랜딩 상태 (권한 확인은 부르는 쪽에서 먼저 한다) */
export async function loadLandingState(shop: Shop): Promise<LandingState> {
  const today = kstDate();
  const landing = await getLandingContent(shop.id);
  const { view, publicCopy } = buildLandingView(shop, landing, { today, extraPhotoOrigins: extraPhotoOrigins() });
  return { landing, slotDefs: landingSlotsForShop(shop, today), view, publicCopy, today };
}

// ── 손님용 공개 페이지 ──

export type PublicPageData =
  | { kind: "notFound" }
  /** 비공개이거나 구독이 끝난 가게 → "준비 중" */
  | { kind: "unavailable" }
  | { kind: "ok"; slug: string; view: LandingView };

/**
 * /s/[slug] 용. 같은 요청 안에서 generateMetadata 와 page 가 같이 불러도 한 번만 읽는다.
 * 돌려주는 view 에는 손님에게 보여도 되는 값만 들어 있다 (메모·주인 정보·결제 정보 없음).
 */
export const getPublicPageData = cache(async (slug: string): Promise<PublicPageData> => {
  if (!validateSlug(slug).ok) return { kind: "notFound" };
  const shop = await getShopBySlug(slug);
  if (!shop || shop.slug !== slug) return { kind: "notFound" };
  if (shop.status !== "published") return { kind: "unavailable" };
  const subscription = await getSubscription(shop.id);
  if (!isSubscriptionUsable(subscription)) return { kind: "unavailable" };
  const { view } = await loadLandingState(shop);
  return { kind: "ok", slug, view };
});

// ── 편집 화면: 최근 AI 후보 ──

export interface SlotCandidates {
  slotId: string;
  candidates: string[];
  generationId: string;
  /** P2 에서 원장님 요청 중 반영하지 못한 부분 */
  notApplied: string;
  createdAt: string;
}

export interface RecentCandidates {
  /** 가장 최근 P1 (전체 만들기) 기록 */
  p1: { generationId: string; createdAt: string; missingInfo: Array<{ slotId: string; needed: string }>; warnings: string[] } | null;
  /** 칸마다 가장 최근 후보 (P1 이후에 다시 만든 P2 가 있으면 그것) */
  bySlot: Record<string, SlotCandidates>;
}

/** 편집 화면에 보여 줄 최근 후보. 화면에 보낼 값만 골라 담는다. */
export async function loadRecentCandidates(shopId: string): Promise<RecentCandidates> {
  const [p1List, p2List] = await Promise.all([
    listGenerations(shopId, { promptId: "P1", limit: 1 }),
    listGenerations(shopId, { promptId: "P2", limit: 30 }),
  ]);
  const bySlot: Record<string, SlotCandidates> = {};
  let p1: RecentCandidates["p1"] = null;

  const latestP1: Generation | undefined = p1List[0];
  const p1Output = latestP1 ? readP1Output(latestP1) : null;
  if (latestP1 && p1Output) {
    p1 = { generationId: latestP1.id, createdAt: latestP1.createdAt, missingInfo: p1Output.missingInfo, warnings: latestP1.warnings };
    for (const s of p1Output.slots) {
      if (s.candidates.length === 0) continue;
      bySlot[s.slotId] = { slotId: s.slotId, candidates: s.candidates, generationId: latestP1.id, notApplied: "", createdAt: latestP1.createdAt };
    }
  }
  // P2 는 최근 것부터 오므로, 칸마다 처음 만난 것(가장 최근)이 P1 보다 새로우면 바꾼다
  const seen = new Set<string>();
  for (const g of p2List) {
    const p2 = readLandingP2(g);
    if (!p2 || seen.has(p2.slotId)) continue;
    seen.add(p2.slotId);
    const current = bySlot[p2.slotId];
    if (p2.output.candidates.length > 0 && (!current || g.createdAt > current.createdAt)) {
      bySlot[p2.slotId] = { slotId: p2.slotId, candidates: p2.output.candidates, generationId: g.id, notApplied: p2.output.notApplied, createdAt: g.createdAt };
    }
  }
  return { p1, bySlot };
}
