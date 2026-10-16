import { isSubscriptionUsable, type Subscription } from "@/lib/types";

/**
 * 지금 이 구독 상태에서 원장님이 할 수 있는 일 (순수 함수).
 * 화면은 이 값으로 버튼을 보여 주고, API 는 같은 함수로 한 번 더 확인한다 (화면만 믿지 않음).
 */

export type SubscriptionFacts = Pick<
  Subscription,
  "plan" | "status" | "provider" | "currentPeriodEnd" | "cancelAtPeriodEnd" | "nextBillingAt" | "pastDueSince"
>;

export interface BillingActionFlags {
  /** 새로 시작: 카드 등록 + 첫 달 결제 */
  canSubscribe: boolean;
  /** 다음 결제일부터 요금제 바꾸기 */
  canChangePlan: boolean;
  /** 해지 (다음 결제일까지는 이용) */
  canCancel: boolean;
  /** 해지 취소 */
  canResume: boolean;
  /** 결제 카드 바꾸기 (연체 중이면 바꾼 카드로 바로 다시 결제) */
  canUpdateCard: boolean;
}

export const NO_ACTIONS: BillingActionFlags = {
  canSubscribe: false,
  canChangePlan: false,
  canCancel: false,
  canResume: false,
  canUpdateCard: false,
};

export interface BillingActionInput {
  subscription: SubscriptionFacts | null;
  /** 저장된 카드(빌링키)가 있는지 */
  hasCard: boolean;
  /** 카드 결제를 받을 수 있는지 (토스 키·가격 준비) */
  cardBilling: boolean;
  /** 결제·해지는 원장님만 (매니저는 보기만) */
  viewer: "owner" | "manager";
  now: Date;
}

export function billingActionsFor(input: BillingActionInput): BillingActionFlags {
  const { subscription: sub, hasCard, cardBilling, viewer, now } = input;
  if (viewer !== "owner") return NO_ACTIONS;

  const isToss = sub?.provider === "toss";
  const usable = isSubscriptionUsable(sub, now);
  const isActiveToss = isToss && sub?.status === "active";
  const isPastDueToss = isToss && sub?.status === "past_due";
  const isScheduledCancel = isToss && sub?.status === "canceled" && sub.cancelAtPeriodEnd && usable;

  return {
    // 구독이 없거나, 끝났거나, 수동 구독이 해지된 뒤면 새로 시작할 수 있다
    canSubscribe: cardBilling && (!sub || (sub.status === "canceled" && (!usable || !isToss))),
    canChangePlan: cardBilling && isActiveToss,
    // 해지는 결제 준비 상태와 상관없이 언제나 할 수 있어야 한다
    canCancel: isActiveToss || isPastDueToss,
    canResume: cardBilling && Boolean(isScheduledCancel) && hasCard,
    canUpdateCard: cardBilling && (isActiveToss || isPastDueToss),
  };
}
