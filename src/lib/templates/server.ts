import "server-only";
import { cache } from "react";
import { getLandingContent, getShopBySlug, getSubscription } from "@/lib/db";
import { validateSlug } from "@/lib/db/slugs";
import { isSubscriptionUsable, type LandingContent, type Shop } from "@/lib/types";
import { kstDate } from "@/lib/utils/time";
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

interface LandingState {
  landing: LandingContent | null;
  slotDefs: LandingSlotDef[];
  view: LandingView;
  publicCopy: PublicCopy;
  today: string;
}

/** 가게 하나의 랜딩 상태 (권한 확인은 부르는 쪽에서 먼저 한다) */
async function loadLandingState(shop: Shop): Promise<LandingState> {
  const today = kstDate();
  const landing = await getLandingContent(shop.id);
  const { view, publicCopy } = buildLandingView(shop, landing, {
    today,
    extraPhotoOrigins: extraPhotoOrigins(),
  });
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
