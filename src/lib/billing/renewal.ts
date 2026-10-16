import "server-only";
import { getSubscription, upsertSubscription } from "@/lib/db";
import type { Subscription } from "@/lib/types";
import type { BillingAccount, ChargeAttempt } from "./account";
import { getBillingAccount, updateBillingAccount } from "./accountStore";
import { isOpenAttempt, newAttempt, sendAttempt, settleOpenAttempt, type ChargeOutcome } from "./charge";
import { chargeCustomerFor, orderNameFor } from "./customer";
import type { BillingDeps } from "./deps";
import { renewalOrderId } from "./ids";
import { refreshShopPages, withBillingLock } from "./lock";
import { billingLog } from "./log";
import { addDaysIso, addMonthsKst, endOfKstDay, isGraceOver, nextRetryAt } from "./period";
import { BILLING_PERIOD_MONTHS } from "./policy";

/**
 * 정기결제 한 가게 처리 (매일 도는 예약 작업과, 연체 중 카드를 바꿨을 때 씀).
 *
 *   결제일이 됨(active/past_due, nextBillingAt <= 오늘 끝) → 다음 기간 요금 결제
 *   - 성공: active, 기간 +1달, 다음 결제일 = 새 기간 끝, 바꾸기로 한 요금제 적용
 *   - 거절: past_due, 재시도 날짜(RETRY_AFTER_DAYS)로 다음 결제일을 옮김. 유예 기간이 끝나면 canceled
 *   - 결과 모름: 그대로 두고 다음 실행 때 같은 주문번호로 확인
 * 해지한 구독(canceled)은 처음부터 고르지 않는다 → 해지 뒤에 결제되는 일이 없다.
 */

export type RenewalResultKind = "charged" | "declined" | "pending" | "canceled" | "config_error" | "skipped";

export interface RenewalReport {
  shopId: string;
  result: RenewalResultKind;
  /** skipped·canceled 이유 */
  reason?: string;
  /** 원장님께 보여 줄 문장 (거절됐을 때) */
  message?: string;
}

export interface RenewalOptions {
  /** 결제일이 아니어도 지금 결제 (연체 중에 원장님이 카드를 바꿨을 때) */
  force?: boolean;
}

/** 잠금을 잡고 정기결제 한 가게 */
export async function processRenewal(shopId: string, deps: BillingDeps, options: RenewalOptions = {}): Promise<RenewalReport> {
  const locked = await withBillingLock(shopId, deps.now(), () => renewLocked(shopId, deps, options));
  return locked.busy ? { shopId, result: "skipped", reason: "locked" } : locked.value;
}

/** 유예 기간이 끝나 해지 */
export async function cancelForNonPayment(shopId: string, now: Date): Promise<void> {
  await upsertSubscription(shopId, {
    status: "canceled",
    nextBillingAt: null,
    cancelAtPeriodEnd: false,
    canceledAt: now.toISOString(),
  });
  await updateBillingAccount(shopId, { pendingPlan: null }, now);
  await refreshShopPages(shopId);
  billingLog("warn", "renewal.canceled_after_grace", { shopId });
}

/** withBillingLock 안에서만 부른다 */
export async function renewLocked(shopId: string, deps: BillingDeps, options: RenewalOptions = {}): Promise<RenewalReport> {
  const now = deps.now();
  const skipped = (reason: string): RenewalReport => ({ shopId, result: "skipped", reason });

  const sub = await getSubscription(shopId);
  if (!sub || sub.provider !== "toss" || (sub.status !== "active" && sub.status !== "past_due")) return skipped("not_billable");
  if (!options.force && (!sub.nextBillingAt || sub.nextBillingAt > endOfKstDay(now))) return skipped("not_due");

  // 유예 기간이 끝났으면 더 결제하지 않고 해지한다
  if (!options.force && sub.status === "past_due" && sub.pastDueSince && isGraceOver(sub.pastDueSince, now)) {
    await cancelForNonPayment(shopId, now);
    return { shopId, result: "canceled", reason: "grace_over" };
  }

  if (!deps.toss || !deps.encryptionKey) {
    billingLog("error", "renewal.billing_not_ready", { shopId, detail: "토스 키 또는 암호화 열쇠 없음" });
    return skipped("billing_off");
  }

  const account = await getBillingAccount(shopId);
  if (!account?.billingKeyCipher) {
    // 카드가 없는 카드 구독 (있으면 안 되는 상태) → 연체로 바꿔 원장님이 카드를 다시 등록하게 한다
    billingLog("error", "renewal.no_billing_key", { shopId });
    const pastDueSince = sub.pastDueSince ?? now.toISOString();
    await upsertSubscription(shopId, { status: "past_due", pastDueSince, nextBillingAt: addDaysIso(now.toISOString(), 1) });
    return { shopId, result: "declined", reason: "no_billing_key", message: "등록된 카드가 없어요. 카드를 다시 등록해 주세요." };
  }

  const outcome = await chargeForNextPeriod(shopId, sub, account, deps);
  if (outcome === "price_not_set") {
    billingLog("error", "renewal.price_not_set", { shopId, detail: "요금제 가격이 설정되지 않아 결제를 건너뜀" });
    return skipped("price_not_set");
  }
  return applyRenewalOutcome(shopId, sub, account, outcome, now);
}

/** 다음 기간 결제: 끝나지 않은 지난 시도가 있으면 그것부터 마무리하고, 아니면 새로 */
async function chargeForNextPeriod(
  shopId: string,
  sub: Subscription,
  account: BillingAccount,
  deps: BillingDeps,
): Promise<ChargeOutcome | "price_not_set"> {
  const now = deps.now();
  const periodStart = sub.currentPeriodEnd ?? sub.nextBillingAt ?? now.toISOString();
  const customer = await chargeCustomerFor(shopId);
  const previous = account.charge?.kind === "renewal" && account.charge.periodStart === periodStart ? account.charge : null;

  if (previous?.state === "paid") {
    // 결제는 됐는데 구독을 고치기 전에 멈췄던 경우 → 다시 결제하지 않고 구독만 고친다
    return { type: "paid", attempt: previous };
  }

  const fresh = async (prev: ChargeAttempt | null): Promise<ChargeOutcome | "price_not_set"> => {
    const plan = account.pendingPlan ?? sub.plan;
    const amount = deps.priceOf(plan);
    if (amount === null) return "price_not_set";
    const attemptNo = prev ? prev.attempt + 1 : 1;
    const attempt = newAttempt(
      {
        kind: "renewal",
        checkoutId: null,
        periodStart,
        periodEnd: addMonthsKst(periodStart, BILLING_PERIOD_MONTHS),
        attempt: attemptNo,
        declines: prev?.declines ?? 0,
        orderId: renewalOrderId(account.seriesId ?? shopId, periodStart, attemptNo),
        plan,
        amount,
      },
      now,
    );
    return sendAttempt(shopId, account, attempt, deps, customer, orderNameFor(plan));
  };

  if (isOpenAttempt(previous)) {
    const settled = await settleOpenAttempt(shopId, account, previous, deps, customer, orderNameFor(previous.plan));
    return settled.type === "void" ? fresh(settled.attempt) : settled;
  }
  return fresh(previous);
}

async function applyRenewalOutcome(
  shopId: string,
  sub: Subscription,
  account: BillingAccount,
  outcome: ChargeOutcome,
  now: Date,
): Promise<RenewalReport> {
  switch (outcome.type) {
    case "paid": {
      const { attempt } = outcome;
      await upsertSubscription(shopId, {
        plan: attempt.plan,
        status: "active",
        currentPeriodEnd: attempt.periodEnd,
        nextBillingAt: attempt.periodEnd,
        pastDueSince: null,
      });
      if (account.pendingPlan === attempt.plan) await updateBillingAccount(shopId, { pendingPlan: null }, now);
      if (attempt.plan !== sub.plan || sub.status !== "active") await refreshShopPages(shopId);
      return { shopId, result: "charged" };
    }
    case "declined": {
      const pastDueSince = sub.pastDueSince ?? now.toISOString();
      if (isGraceOver(pastDueSince, now)) {
        await cancelForNonPayment(shopId, now);
        return { shopId, result: "canceled", reason: "grace_over", message: outcome.message };
      }
      await upsertSubscription(shopId, {
        status: "past_due",
        pastDueSince,
        nextBillingAt: nextRetryAt(pastDueSince, Math.max(1, outcome.attempt.declines)),
      });
      return { shopId, result: "declined", message: outcome.message };
    }
    case "config_error":
      return { shopId, result: "config_error", reason: outcome.code };
    case "unknown":
    case "void":
      return { shopId, result: "pending" };
  }
}
