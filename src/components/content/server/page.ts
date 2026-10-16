import "server-only";
import { requireDashboardShop } from "@/lib/auth/context";
import { listPosts } from "@/lib/db";
import { getQuotaSummary } from "@/lib/quota/summary";
import { isSubscriptionUsable, type PostKind } from "@/lib/types";
import { findQuotaItem, type QuotaSummary } from "@/lib/types/api";
import { kstDate } from "@/lib/utils/time";
import { toContentShop } from "../lib/contentShop";
import { contentFeatureInfo, gateFor, type ContentFeature, type GateState } from "../lib/gating";
import { toClientPost } from "./posts";

/**
 * SNS·플레이스 글 화면(서버 컴포넌트)이 처음 그릴 때 필요한 값을 한 번에 읽는다.
 *
 * - 지금 다루는 가게는 requireDashboardShop() 이 정한다 (원장님 본인 가게, 또는 매니저가 "대신 수정하기"로 고른 프리미엄 가게).
 *   그래서 언제나 shop.id 를 쓰고 "원장님 본인 가게"라고 가정하지 않는다.
 * - 화면에는 toContentShop / toClientPost 로 고른 값만 넘긴다 (메모·구독·만든 사람 uid 는 안 보냄).
 */
export async function loadContentPage(feature: ContentFeature, kinds: PostKind[]) {
  const { shop, subscription, actingAs } = await requireDashboardShop();
  const info = contentFeatureInfo(feature);
  // 매니저는 관리 목적으로 언제나, 원장님은 구독이 살아 있을 때 (서버 API 도 같은 규칙으로 다시 확인)
  const subscriptionUsable = actingAs === "manager" || isSubscriptionUsable(subscription);
  const gate: GateState = gateFor({
    plan: shop.plan,
    feature,
    actor: actingAs,
    subscriptionUsable,
    hasShopName: shop.name.trim().length > 0,
    mode: info.mode,
  });

  const contentShop = toContentShop(shop);
  const [quota, lists] = await Promise.all([getQuotaSummary(shop), Promise.all(kinds.map((kind) => listPosts(shop.id, { kind, limit: 30 })))]);
  const posts = lists
    .flat()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((p) => toClientPost(p, contentShop));

  return {
    shop,
    contentShop,
    actingAs,
    gate,
    quota: quota ? findQuotaItem(quota, feature, actingAs) : null,
    posts,
    today: kstDate(),
  };
}

/** 한눈에 보기(허브) 화면: 기능마다 쓸 수 있는지·남은 횟수, 최근 초안 */
export async function loadContentHub() {
  const { shop, subscription, actingAs } = await requireDashboardShop();
  const subscriptionUsable = actingAs === "manager" || isSubscriptionUsable(subscription);
  const contentShop = toContentShop(shop);
  const [quota, recent]: [QuotaSummary | null, Awaited<ReturnType<typeof listPosts>>] = await Promise.all([
    getQuotaSummary(shop),
    listPosts(shop.id, { limit: 10 }),
  ]);
  return { shop, contentShop, actingAs, subscriptionUsable, quota, posts: recent.map((p) => toClientPost(p, contentShop)) };
}
