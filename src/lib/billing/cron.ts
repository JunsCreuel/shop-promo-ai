import "server-only";
import { getSubscription, listSubscriptions, listSubscriptionsDue, upsertSubscription } from "@/lib/db";
import type { Subscription } from "@/lib/types";
import { billingAvailability } from "./availability";
import { safeEqual } from "./compare";
import type { BillingDeps } from "./deps";
import { refreshShopPages, withBillingLock } from "./lock";
import { billingLog } from "./log";
import { addDaysIso, endOfKstDay } from "./period";
import { CRON_TIME_BUDGET_MS, MANUAL_GRACE_DAYS } from "./policy";
import { processRenewal, type RenewalResultKind } from "./renewal";

/**
 * 매일 도는 정기결제 예약 작업 (GET/POST /api/cron/billing).
 * 몇 번을 불러도 안전하다 (결제일이 지난 구독만, 가게마다 잠금, 같은 기간은 같은 주문번호·멱등키).
 * 한 시간마다 불러도 된다 — 결제일이 아닌 구독은 건너뛴다.
 *
 *  1. 결제일이 된 카드 구독 결제 (실패하면 재시도 날짜로, 유예 기간이 끝나면 해지) — renewal.ts
 *  2. 기간이 끝나고 MANUAL_GRACE_DAYS 가 지난 수동 구독 해지
 */

export interface CronSummary {
  /** 살펴본 구독 수 */
  checked: number;
  charged: number;
  declined: number;
  pending: number;
  canceled: number;
  configErrors: number;
  skipped: number;
  /** 기간이 끝나 해지한 수동 구독 */
  manualExpired: number;
  /** 처리 중 예상하지 못한 오류 */
  errors: number;
  /** 시간이 모자라 다음 실행으로 넘긴 수 */
  deferred: number;
  /** 카드 결제 준비가 안 돼서 결제는 하지 않았는지 */
  cardBillingOff: boolean;
}

type CountField = Exclude<keyof CronSummary, "cardBillingOff">;

const RESULT_TO_FIELD: Record<RenewalResultKind, CountField> = {
  charged: "charged",
  declined: "declined",
  pending: "pending",
  canceled: "canceled",
  config_error: "configErrors",
  skipped: "skipped",
};

function emptySummary(cardBillingOff: boolean): CronSummary {
  return {
    checked: 0,
    charged: 0,
    declined: 0,
    pending: 0,
    canceled: 0,
    configErrors: 0,
    skipped: 0,
    manualExpired: 0,
    errors: 0,
    deferred: 0,
    cardBillingOff,
  };
}

/** 수동 구독이 기간 끝 + 유예일을 넘겼는지 */
export function isManualExpired(sub: Pick<Subscription, "status" | "currentPeriodEnd">, now: Date): boolean {
  if (sub.status !== "manual" || !sub.currentPeriodEnd) return false;
  return now.getTime() >= new Date(addDaysIso(sub.currentPeriodEnd, MANUAL_GRACE_DAYS)).getTime();
}

export async function runBillingCron(deps: BillingDeps, options: { budgetMs?: number } = {}): Promise<CronSummary> {
  const startedAt = Date.now();
  const budgetMs = options.budgetMs ?? CRON_TIME_BUDGET_MS;
  const now = deps.now();
  const availability = billingAvailability(deps);
  const summary = emptySummary(!availability.cardBilling);
  const outOfTime = () => Date.now() - startedAt > budgetMs;

  // 1) 결제일이 된 카드 구독 (active / past_due 만 → 해지한 구독은 여기 없다)
  const due = (await listSubscriptionsDue(endOfKstDay(now))).filter((s) => s.provider === "toss");
  for (const sub of due) {
    if (outOfTime()) {
      summary.deferred += 1;
      continue;
    }
    summary.checked += 1;
    try {
      const report = await processRenewal(sub.shopId, deps);
      summary[RESULT_TO_FIELD[report.result]] += 1;
    } catch (err) {
      summary.errors += 1;
      billingLog("error", "cron.renewal_error", { shopId: sub.shopId, detail: err instanceof Error ? err.name : "unknown" });
    }
  }

  // 2) 기간이 끝난 수동 구독
  const all = await listSubscriptions();
  for (const sub of all.filter((s) => isManualExpired(s, now))) {
    if (outOfTime()) {
      summary.deferred += 1;
      continue;
    }
    summary.checked += 1;
    try {
      const result = await withBillingLock(sub.shopId, now, async () => {
        // 잠금을 잡은 뒤 다시 읽는다 (그 사이 매니저가 기간을 늘렸을 수 있음)
        const latest = await getSubscription(sub.shopId);
        if (!latest || !isManualExpired(latest, now)) return false;
        await upsertSubscription(sub.shopId, { status: "canceled", canceledAt: now.toISOString(), nextBillingAt: null });
        return true;
      });
      if (result.busy || !result.value) {
        summary.skipped += 1;
        continue;
      }
      summary.manualExpired += 1;
      await refreshShopPages(sub.shopId);
      billingLog("info", "cron.manual_expired", { shopId: sub.shopId });
    } catch (err) {
      summary.errors += 1;
      billingLog("error", "cron.manual_expire_error", { shopId: sub.shopId, detail: err instanceof Error ? err.name : "unknown" });
    }
  }

  billingLog("info", "cron.done", {
    count: summary.checked,
    detail: `charged=${summary.charged} declined=${summary.declined} pending=${summary.pending} canceled=${summary.canceled} manualExpired=${summary.manualExpired} errors=${summary.errors} deferred=${summary.deferred}`,
  });
  return summary;
}

/**
 * 예약 작업 호출 확인: Authorization: Bearer {CRON_SECRET}.
 * 길이가 달라도 비교 시간이 같도록 해시끼리 timingSafeEqual 로 비교한다.
 * 비밀값이 설정되지 않았으면 언제나 거절한다.
 */
export function isAuthorizedCronRequest(authorization: string | null, secret: string | null): boolean {
  if (!secret || !authorization) return false;
  return safeEqual(authorization, `Bearer ${secret}`);
}
