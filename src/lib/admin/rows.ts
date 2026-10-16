import { buildQuotaSummary } from "@/lib/quota/rules";
import type { MonthlyCounts } from "@/lib/quota/count";
import {
  featureOfPrompt,
  type AiUsage,
  type AppUser,
  type LandingContent,
  type Shop,
  type Subscription,
  type Visit,
} from "@/lib/types";
import type { AdminShopRow, AdminUsageSummary } from "./types";

/**
 * 가게 목록 한 줄 만들기 (순수 함수 — 테스트 쉬움).
 * 문서를 그대로 넘기지 않고 목록에 필요한 값만 고른다 (메모·결제 키 없음).
 */

type UsageLike = Pick<AiUsage, "promptId" | "triggeredBy" | "countedToQuota" | "costUsd" | "errorType" | "createdAt">;

/** 이번 달 aiUsage 목록 → 사용 요약 */
export function summarizeUsage(shop: Pick<Shop, "id" | "plan">, usages: UsageLike[], yearMonth: string): AdminUsageSummary {
  const counts: MonthlyCounts = { yearMonth, owner: {}, manager: {} };
  let costUsd = 0;
  let p9Failures = 0;
  for (const u of usages) {
    costUsd += Number.isFinite(u.costUsd) ? u.costUsd : 0;
    if (u.promptId === "P9" && u.errorType !== null) p9Failures += 1;
    if (!u.countedToQuota || (u.triggeredBy !== "owner" && u.triggeredBy !== "manager")) continue;
    const feature = featureOfPrompt(u.promptId);
    const pool = counts[u.triggeredBy];
    pool[feature] = (pool[feature] ?? 0) + 1;
  }
  // 한도는 모듈 A 의 규칙(src/config/plans.ts 의 임시값)을 그대로 쓴다
  const quota = buildQuotaSummary(shop, counts, 0);
  const exhausted = [...quota.owner, ...quota.manager].filter((i) => i.enabled && i.limit > 0 && i.remaining === 0).length;
  const sum = (pool: MonthlyCounts["owner"]) => Object.values(pool).reduce((a, b) => a + (b ?? 0), 0);
  return {
    yearMonth,
    ownerCounted: sum(counts.owner),
    managerCounted: sum(counts.manager),
    exhaustedFeatures: exhausted,
    costUsd: Math.round(costUsd * 10000) / 10000,
    p9Failures,
    totalCalls: usages.length,
  };
}

/** 가게별 가장 최근 방문. 같은 날 기록이 여러 개면 나중에 남긴 것 (그 기록의 다음 방문일을 쓴다) */
export function latestVisitByShop(visits: Array<Pick<Visit, "shopId" | "date" | "nextVisitAt" | "createdAt">>) {
  const latest = new Map<string, Pick<Visit, "date" | "nextVisitAt" | "createdAt">>();
  for (const v of visits) {
    const prev = latest.get(v.shopId);
    if (!prev || `${v.date}|${v.createdAt}` > `${prev.date}|${prev.createdAt}`) latest.set(v.shopId, v);
  }
  return new Map([...latest].map(([shopId, v]) => [shopId, { date: v.date, nextVisitAt: v.nextVisitAt }]));
}

export function buildShopRow(input: {
  shop: Shop;
  subscription: Pick<Subscription, "status"> | null;
  owner: Pick<AppUser, "name" | "email"> | null;
  latestVisit: Pick<Visit, "date" | "nextVisitAt"> | null;
  usage: AdminUsageSummary | null;
  landing: Pick<LandingContent, "p9"> | null;
}): AdminShopRow {
  const { shop } = input;
  return {
    id: shop.id,
    name: shop.name,
    slug: shop.slug,
    status: shop.status,
    plan: shop.plan,
    subscriptionStatus: input.subscription?.status ?? null,
    ownerName: input.owner?.name ?? "",
    ownerEmail: input.owner?.email ?? "",
    lastVisitDate: input.latestVisit?.date ?? null,
    nextVisitAt: input.latestVisit?.nextVisitAt ?? null,
    usage: input.usage,
    landingP9: input.landing?.p9.status ?? "none",
    createdAt: shop.createdAt,
  };
}
