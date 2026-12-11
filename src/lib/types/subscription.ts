import { z } from "zod";
import { isoDateTimeSchema, planIdSchema } from "./common";

/**
 * subscriptions/{shopId} — 가게의 구독 (가게 하나에 문서 하나, 문서 id = shopId).
 * 결제 키(billingKeyRef, customerKey)는 서버에서만 다룬다. 화면에는 toPublicSubscription() 결과만 보낸다.
 */

/**
 * - active: 정상 결제 중
 * - trialing: 체험 중
 * - manual: 매니저가 수동으로 켠 구독 (계좌이체 등, PG 심사 전)
 * - past_due: 결제 실패, 유예 기간
 * - canceled: 해지 (currentPeriodEnd 까지는 이용 가능)
 */
export const SUBSCRIPTION_STATUSES = [
  "active",
  "past_due",
  "canceled",
  "trialing",
  "manual",
] as const;
export const subscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>;

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: "이용 중",
  trialing: "체험 중",
  manual: "이용 중(수동)",
  past_due: "결제 확인 필요",
  canceled: "해지됨",
};

export const PAYMENT_PROVIDERS = ["toss", "portone", "manual"] as const;
export const paymentProviderSchema = z.enum(PAYMENT_PROVIDERS);
export type PaymentProvider = z.infer<typeof paymentProviderSchema>;

export const subscriptionSchema = z.object({
  shopId: z.string().min(1),
  plan: planIdSchema,
  status: subscriptionStatusSchema,
  provider: paymentProviderSchema.default("manual"),
  /** 다음 결제 예정 시각 */
  nextBillingAt: isoDateTimeSchema.nullable().default(null),
  /** 지금 결제 기간이 끝나는 시각 (해지해도 이때까지 이용 가능) */
  currentPeriodEnd: isoDateTimeSchema.nullable().default(null),
  cancelAtPeriodEnd: z.boolean().default(false),
  canceledAt: isoDateTimeSchema.nullable().default(null),
  /** 결제 실패가 시작된 시각 (유예 기간 계산) */
  pastDueSince: isoDateTimeSchema.nullable().default(null),
  /** [서버 전용] 정기결제 키를 보관한 곳의 참조. 화면에 보내지 않는다. */
  billingKeyRef: z.string().nullable().default(null),
  /** [서버 전용] PG 고객 키 */
  customerKey: z.string().nullable().default(null),
  /** 수동 활성화 등 메모 (매니저용) */
  note: z.string().default(""),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type Subscription = z.infer<typeof subscriptionSchema>;
export type SubscriptionInput = z.input<typeof subscriptionSchema>;

/** 화면에 보내도 되는 구독 정보 (결제 키 제외) */
export type PublicSubscription = Omit<Subscription, "billingKeyRef" | "customerKey">;

export function toPublicSubscription(sub: Subscription): PublicSubscription {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { billingKeyRef, customerKey, ...rest } = sub;
  return rest;
}

/**
 * 지금 서비스를 쓸 수 있는 구독인지.
 * - active / trialing / manual / past_due(유예 기간) → 사용 가능
 * - canceled → currentPeriodEnd 가 아직 안 지났으면 사용 가능
 * - 구독 문서가 없으면(결제 전) 사용 불가
 */
export function isSubscriptionUsable(
  sub: Pick<Subscription, "status" | "currentPeriodEnd"> | null,
  now: Date = new Date(),
): boolean {
  if (!sub) return false;
  if (sub.status === "canceled") {
    return (
      sub.currentPeriodEnd !== null && new Date(sub.currentPeriodEnd).getTime() > now.getTime()
    );
  }
  return true;
}
