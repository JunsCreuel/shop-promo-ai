import "server-only";
import { PLANS, PLAN_ORDER } from "@/config/plans";
import { listPaymentsByShop, getSubscription } from "@/lib/db";
import {
  SUBSCRIPTION_STATUS_LABELS,
  isSubscriptionUsable,
  type Payment,
  type PaymentStatus,
  type Shop,
  type Subscription,
} from "@/lib/types";
import { formatKoreanDate } from "@/lib/utils/time";
import { formatWon } from "@/lib/utils/won";
import type { BillingAccount } from "./account";
import { getBillingAccount } from "./accountStore";
import { billingAvailability } from "./availability";
import { isOpenAttempt } from "./charge";
import type { BillingDeps } from "./deps";
import { graceEndsAt, isPast } from "./period";
import { billingActionsFor } from "./rules";
import type { BillingCurrentView, BillingPageData, BillingPaymentView, BillingPlanView, Tone } from "./clientTypes";

/**
 * /dashboard/billing 화면에 보낼 값만 골라 만든다.
 * 결제 키(billingKeyCipher, customerKey, billingKeyRef), 주문번호, 매니저 메모(note), PG 결제 키는 넣지 않는다.
 */

const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: Tone }> = {
  pending: { label: "확인 중", tone: "info" },
  paid: { label: "결제 완료", tone: "success" },
  failed: { label: "결제 안 됨", tone: "danger" },
  canceled: { label: "취소", tone: "neutral" },
  refunded: { label: "환불", tone: "neutral" },
};

const METHOD_LABELS: Record<Payment["method"], string> = { card: "카드", transfer: "계좌이체", manual: "수동 기록" };

export function priceLabel(price: number | null): string {
  return price === null ? "가격 준비 중" : `월 ${formatWon(price)} (부가세 별도)`;
}

export function toCurrentView(sub: Subscription, account: BillingAccount | null, now: Date): BillingCurrentView {
  const usable = isSubscriptionUsable(sub, now);
  const cancelScheduled = sub.status === "canceled" && sub.cancelAtPeriodEnd && usable;
  const pastDue = sub.status === "past_due";
  let statusLabel = SUBSCRIPTION_STATUS_LABELS[sub.status];
  let statusTone: Tone = "success";
  if (cancelScheduled) {
    statusLabel = "해지 예약됨";
    statusTone = "warning";
  } else if (pastDue) {
    statusTone = "warning";
  } else if (sub.status === "canceled") {
    statusTone = "neutral";
  }
  const isCard = sub.provider === "toss" || sub.provider === "portone";
  return {
    plan: sub.plan,
    planName: PLANS[sub.plan].name,
    statusLabel,
    statusTone,
    provider: isCard ? "card" : "manual",
    usable,
    nextBillingLabel: sub.nextBillingAt ? formatKoreanDate(sub.nextBillingAt) : null,
    periodEndLabel: sub.currentPeriodEnd ? formatKoreanDate(new Date(new Date(sub.currentPeriodEnd).getTime() - 1).toISOString()) : null,
    cancelScheduled,
    pastDue,
    graceEndLabel: pastDue && sub.pastDueSince ? formatKoreanDate(graceEndsAt(sub.pastDueSince)) : null,
    pendingPlanName: isCard && account?.pendingPlan && account.pendingPlan !== sub.plan ? PLANS[account.pendingPlan].name : null,
    card: isCard && account?.card ? { company: account.card.company, numberTail: account.card.numberTail } : null,
    manualPeriodOver: sub.status === "manual" && isPast(sub.currentPeriodEnd, now),
  };
}

export function toPaymentView(payment: Payment): BillingPaymentView {
  const status = PAYMENT_STATUS[payment.status];
  return {
    id: payment.id,
    dateLabel: formatKoreanDate(payment.paidAt ?? payment.createdAt),
    planName: PLANS[payment.plan].name,
    amountLabel: formatWon(payment.amount),
    statusLabel: status.label,
    statusTone: status.tone,
    methodLabel: METHOD_LABELS[payment.method],
    failureMessage: payment.status === "failed" ? payment.failureMessage : null,
  };
}

export async function loadBillingPageData(shop: Shop, viewer: "owner" | "manager", deps: BillingDeps): Promise<BillingPageData> {
  const now = deps.now();
  const [sub, account, payments] = await Promise.all([
    getSubscription(shop.id),
    getBillingAccount(shop.id),
    listPaymentsByShop(shop.id, { limit: 24 }),
  ]);
  const availability = billingAvailability(deps);
  const pendingPlan = sub?.provider === "toss" ? (account?.pendingPlan ?? null) : null;

  const plans: BillingPlanView[] = PLAN_ORDER.map((id) => {
    const info = PLANS[id];
    const price = deps.priceOf(id);
    return {
      id,
      name: info.name,
      summary: info.summary,
      priceLabel: priceLabel(price),
      highlights: info.highlights,
      includesManagerVisit: info.includesManagerVisit,
      purchasable: availability.purchasablePlans.includes(id),
      isCurrent: Boolean(sub && isSubscriptionUsable(sub, now) && sub.plan === id),
      isPending: pendingPlan === id && sub?.plan !== id,
    };
  });

  const checkout = account?.checkout ?? null;
  const openCheckoutId =
    viewer === "owner" &&
    checkout?.state === "key_issued" &&
    checkout.purpose === "subscribe" &&
    isOpenAttempt(account?.charge ?? null) &&
    account?.charge?.checkoutId === checkout.id
      ? checkout.id
      : null;

  return {
    shopId: shop.id,
    viewer,
    cardBilling: availability.cardBilling,
    testMode: availability.testMode,
    current: sub ? toCurrentView(sub, account, now) : null,
    plans,
    payments: payments.map(toPaymentView),
    actions: billingActionsFor({
      subscription: sub,
      hasCard: Boolean(account?.billingKeyCipher),
      cardBilling: availability.cardBilling,
      viewer,
      now,
    }),
    openCheckoutId,
  };
}
