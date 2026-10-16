import "server-only";
import { PLANS } from "@/config/plans";
import { getSubscription, upsertSubscription } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { PlanId, SessionUser, Shop } from "@/lib/types";
import { getBillingAccount, updateBillingAccount } from "./accountStore";
import { billingAvailability } from "./availability";
import type { BillingDeps } from "./deps";
import { refreshShopPages, withBillingLock } from "./lock";
import { billingLog } from "./log";
import { billingActionsFor, type BillingActionFlags } from "./rules";
import { formatKoreanDate } from "@/lib/utils/time";

/**
 * 원장님의 구독 바꾸기: 요금제 변경(다음 결제일부터), 해지(다음 결제일까지 이용), 해지 취소.
 * 모두 잠금을 잡고, 지금 상태로 할 수 있는 일인지(rules.ts) 서버에서 다시 확인한다.
 * 부르기 전에 assertBillingOwner 로 "이 가게의 원장님"인지 확인해야 한다.
 */

const BUSY_MESSAGE = "결제를 처리하고 있어요. 잠시 뒤 다시 시도해 주세요.";

async function currentFlags(user: SessionUser, shop: Shop, deps: BillingDeps): Promise<BillingActionFlags> {
  const [sub, account] = await Promise.all([getSubscription(shop.id), getBillingAccount(shop.id)]);
  return billingActionsFor({
    subscription: sub,
    hasCard: Boolean(account?.billingKeyCipher),
    cardBilling: billingAvailability(deps).cardBilling,
    viewer: user.role,
    now: deps.now(),
  });
}

async function locked<T>(shopId: string, deps: BillingDeps, work: () => Promise<T>): Promise<T> {
  const result = await withBillingLock(shopId, deps.now(), work);
  if (result.busy) throw new HttpError(409, "conflict", BUSY_MESSAGE);
  return result.value;
}

/**
 * 요금제 바꾸기: 다음 결제일부터 새 요금제로 결제한다 (지금 기간은 그대로).
 * 지금과 같은 요금제를 고르면 예약을 취소한다.
 * (바로 바꾸고 차액을 계산하는 방식은 환불 규정이 정해진 뒤에 — 정하기)
 */
export async function schedulePlanChange(user: SessionUser, shop: Shop, plan: PlanId, deps: BillingDeps): Promise<{ message: string }> {
  return locked(shop.id, deps, async () => {
    const flags = await currentFlags(user, shop, deps);
    if (!flags.canChangePlan) throw new HttpError(409, "conflict", "지금은 요금제를 바꿀 수 없어요.");
    if (deps.priceOf(plan) === null) throw new HttpError(400, "invalid_request", "아직 결제할 수 없는 요금제예요.");
    const sub = await getSubscription(shop.id);
    if (!sub) throw new HttpError(409, "conflict", "지금은 요금제를 바꿀 수 없어요.");

    const pendingPlan = plan === sub.plan ? null : plan;
    await updateBillingAccount(shop.id, { pendingPlan }, deps.now());
    billingLog("info", "plan.change_scheduled", { shopId: shop.id, detail: pendingPlan ?? "cleared" });
    if (!pendingPlan) return { message: "요금제 변경을 취소했어요." };
    const when = sub.nextBillingAt ? `${formatKoreanDate(sub.nextBillingAt)}부터` : "다음 결제일부터";
    return { message: `${when} ${PLANS[plan].name} 요금제로 바뀌어요.` };
  });
}

/**
 * 해지: 다음 결제일까지는 그대로 쓰고, 그 뒤로는 결제하지 않는다.
 * status 를 canceled 로 바꾸고 nextBillingAt 을 지운다 → 정기결제 대상(active/past_due)에서 바로 빠진다.
 * 이용은 currentPeriodEnd 까지 (isSubscriptionUsable). 연체 중이면 바로 끝난다(이미 기간이 지났으므로).
 */
export async function cancelSubscription(user: SessionUser, shop: Shop, deps: BillingDeps): Promise<{ message: string }> {
  return locked(shop.id, deps, async () => {
    const flags = await currentFlags(user, shop, deps);
    const sub = await getSubscription(shop.id);
    if (!flags.canCancel || !sub) {
      if (sub?.provider === "manual") throw new HttpError(409, "conflict", "수동으로 관리하는 구독이에요. 해지는 담당 매니저에게 말씀해 주세요.");
      throw new HttpError(409, "conflict", "해지할 구독이 없어요.");
    }
    const now = deps.now();
    const wasPastDue = sub.status === "past_due";
    await upsertSubscription(shop.id, {
      status: "canceled",
      cancelAtPeriodEnd: !wasPastDue,
      canceledAt: now.toISOString(),
      nextBillingAt: null,
    });
    await updateBillingAccount(shop.id, { pendingPlan: null }, now);
    if (wasPastDue) await refreshShopPages(shop.id);
    billingLog("info", "subscription.canceled_by_owner", { shopId: shop.id, detail: wasPastDue ? "past_due" : "at_period_end" });
    if (wasPastDue || !sub.currentPeriodEnd) return { message: "해지했어요. 더 이상 결제되지 않아요." };
    return { message: `해지했어요. ${formatKoreanDate(sub.currentPeriodEnd)}까지는 그대로 쓸 수 있고, 그 뒤로는 결제되지 않아요.` };
  });
}

/** 해지 취소: 이용 기간이 끝나기 전이면 다시 정기결제를 이어 간다 */
export async function resumeSubscription(user: SessionUser, shop: Shop, deps: BillingDeps): Promise<{ message: string }> {
  return locked(shop.id, deps, async () => {
    const flags = await currentFlags(user, shop, deps);
    const sub = await getSubscription(shop.id);
    if (!flags.canResume || !sub?.currentPeriodEnd) throw new HttpError(409, "conflict", "해지를 취소할 수 없어요. 요금제를 새로 시작해 주세요.");
    await upsertSubscription(shop.id, {
      status: "active",
      cancelAtPeriodEnd: false,
      canceledAt: null,
      nextBillingAt: sub.currentPeriodEnd,
    });
    billingLog("info", "subscription.resumed", { shopId: shop.id });
    return { message: `해지를 취소했어요. ${formatKoreanDate(sub.currentPeriodEnd)}에 다음 결제가 돼요.` };
  });
}
