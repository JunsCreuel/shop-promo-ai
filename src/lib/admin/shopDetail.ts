import "server-only";
import { getLandingContent, getSubscription, getUser, listAiUsage, listGenerations } from "@/lib/db";
import { getQuotaSummary } from "@/lib/quota/summary";
import { toPublicSubscription, type P9Status, type PublicSubscription, type Shop } from "@/lib/types";
import type { QuotaSummary } from "@/lib/types/api";
import { kstMonthRange, kstYearMonth } from "@/lib/utils/time";
import { listAdminAuditByShop } from "./audit";
import { summarizeUsage } from "./rows";
import { listVisitViews, managerNameMap } from "./visits";
import type { AdminAuditView, AdminGenerationView, AdminUsageSummary, AdminVisitView } from "./types";

/**
 * /admin/shops/[id] 가게 상세에 쓸 값 (서버 전용).
 * 부르기 전에 requireAdminPageShop 으로 매니저·가게를 확인한다.
 * 화면에 넘길 값만 고른다 (결제 키 제외 구독, 원장님 연락처, 생성 기록은 이름·시각·상태만).
 */

export interface AdminShopDetail {
  owner: { name: string; email: string; phone: string } | null;
  subscription: PublicSubscription | null;
  quota: QuotaSummary | null;
  usage: AdminUsageSummary | null;
  landingP9: P9Status;
  generations: AdminGenerationView[];
  recentVisits: AdminVisitView[];
  audit: AdminAuditView[] | null;
}

/** 실패해도 상세 화면 전체가 깨지지 않게, 그 부분만 비운다 */
async function orNull<T>(what: string, shopId: string, promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (err) {
    console.error(`[admin] ${what} 를 읽지 못했어요 shop=${shopId}`, (err as Error).message);
    return null;
  }
}

export async function loadAdminShopDetail(shop: Shop, now: Date = new Date()): Promise<AdminShopDetail> {
  const yearMonth = kstYearMonth(now);
  const { start, end } = kstMonthRange(yearMonth);

  const [owner, subscription, quota, usages, landing, generations, recentVisits, audit, names] = await Promise.all([
    orNull("원장님 정보", shop.id, getUser(shop.ownerUid)),
    orNull("구독", shop.id, getSubscription(shop.id)),
    getQuotaSummary(shop),
    orNull("aiUsage", shop.id, listAiUsage({ shopId: shop.id, start, end })),
    orNull("랜딩 문구", shop.id, getLandingContent(shop.id)),
    orNull("생성 기록", shop.id, listGenerations(shop.id, { limit: 10 })),
    orNull("방문 기록", shop.id, listVisitViews(shop.id, 3)),
    orNull("작업 기록", shop.id, listAdminAuditByShop(shop.id, { limit: 10 })),
    orNull("매니저 이름", shop.id, managerNameMap()),
  ]);

  return {
    owner: owner ? { name: owner.name, email: owner.email, phone: owner.phone } : null,
    subscription: subscription ? toPublicSubscription(subscription) : null,
    quota,
    usage: usages ? summarizeUsage(shop, usages, yearMonth) : null,
    landingP9: landing?.p9.status ?? "none",
    generations: (generations ?? []).map((g) => ({
      id: g.id,
      promptId: g.promptId,
      triggeredBy: g.triggeredBy,
      createdAt: g.createdAt,
      p9Status: g.p9Status ?? null,
      warningCount: g.warnings.length,
    })),
    recentVisits: recentVisits ?? [],
    audit: audit
      ? audit.map((a) => ({ id: a.id, action: a.action, managerName: names?.get(a.managerUid) ?? "", at: a.at }))
      : null,
  };
}
