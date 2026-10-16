import { z } from "zod";
import { isoDateTimeSchema, planIdSchema } from "@/lib/types";

/**
 * billingAccounts/{shopId} — 가게의 결제 정보 (서버 전용 컬렉션, 화면에 절대 보내지 않음).
 *
 * subscriptions/{shopId} 는 "무슨 요금제를 언제까지" 를, 이 문서는 "어떻게 결제하는지" 를 담는다.
 * - customerKey: 토스 구매자 키 (무작위, 가게마다 하나)
 * - billingKeyCipher: 암호화한 빌링키 (crypto.ts). 원문은 어디에도 저장하지 않는다.
 * - card: 화면에 보여 줄 카드 요약 (카드사, 끝 4자리)만. 카드 번호는 우리 서버에 오지 않는다.
 * - checkout: 진행 중인 카드 등록 한 번 (성공 주소로 돌아왔을 때 확인용)
 * - charge: 마지막 결제 시도 (결과를 모르는 결제를 다시 확인하고, 같은 결제를 두 번 하지 않게)
 * - lock: 같은 가게의 결제를 동시에 두 번 처리하지 않게 잡는 잠금
 */

export const CHECKOUT_PURPOSES = ["subscribe", "card"] as const;
export type CheckoutPurpose = (typeof CHECKOUT_PURPOSES)[number];

export const checkoutSchema = z.object({
  id: z.string().min(1),
  /** subscribe = 새로 시작(카드 등록 + 첫 결제), card = 카드만 바꾸기 */
  purpose: z.enum(CHECKOUT_PURPOSES),
  /** subscribe 일 때 고른 요금제 */
  plan: planIdSchema.nullable().default(null),
  /** 카드 등록을 시작한 사람 (돌아왔을 때 같은 사람인지 확인) */
  uid: z.string().min(1),
  createdAt: isoDateTimeSchema,
  expiresAt: isoDateTimeSchema,
  /** pending → key_issued(카드 등록됨) → done / failed */
  state: z.enum(["pending", "key_issued", "done", "failed"]),
  resultCode: z.string().nullable().default(null),
  resultMessage: z.string().nullable().default(null),
});
export type Checkout = z.infer<typeof checkoutSchema>;

/**
 * 결제 시도 상태
 * - in_flight: 토스에 보내는 중 (서버가 멈추면 이 상태로 남는다 → 결과를 모름과 같다)
 * - unknown: 결과를 모름 → 같은 주문번호로 다시 확인
 * - paid / declined / config_error: 끝남
 * - void: 결과를 몰랐는데 토스에 확인해 보니 결제되지 않았음 → 새 주문번호로 다시 해도 된다
 */
export const CHARGE_STATES = ["in_flight", "unknown", "paid", "declined", "config_error", "void"] as const;
export type ChargeState = (typeof CHARGE_STATES)[number];

export const chargeAttemptSchema = z.object({
  /** first = 구독 시작 첫 결제, renewal = 정기결제 */
  kind: z.enum(["first", "renewal"]),
  /** 첫 결제면 카드 등록(checkout) id */
  checkoutId: z.string().nullable().default(null),
  /** 이 결제로 이용할 기간 */
  periodStart: isoDateTimeSchema,
  periodEnd: isoDateTimeSchema,
  /** 이 기간의 몇 번째 시도인지 (주문번호에 들어감) */
  attempt: z.number().int().min(1),
  /** 이 기간에 카드사가 거절한 횟수 (재시도 날짜 계산) */
  declines: z.number().int().min(0).default(0),
  orderId: z.string().min(6).max(64),
  /** payments/{id} */
  paymentId: z.string().nullable().default(null),
  plan: planIdSchema,
  /** 원 단위 (서버 설정에서 온 값) */
  amount: z.number().int().positive(),
  state: z.enum(CHARGE_STATES),
  /** 처음 토스에 보낸 시각 */
  startedAt: isoDateTimeSchema,
  lastCode: z.string().nullable().default(null),
});
export type ChargeAttempt = z.infer<typeof chargeAttemptSchema>;

export const billingCardSchema = z.object({
  company: z.string().default(""),
  /** 가린 카드 번호의 끝 4자리 (예: "123*") */
  numberTail: z.string().default(""),
  cardType: z.string().default(""),
});
export type BillingCard = z.infer<typeof billingCardSchema>;

export const billingAccountSchema = z.object({
  shopId: z.string().min(1),
  customerKey: z.string().min(2).max(50),
  billingKeyCipher: z.string().nullable().default(null),
  /** 카드를 바꿀 때마다 1씩 늘어남 */
  keyVersion: z.number().int().min(0).default(0),
  card: billingCardSchema.nullable().default(null),
  cardRegisteredAt: isoDateTimeSchema.nullable().default(null),
  /** 구독 묶음 id (첫 결제 때 정함, 정기결제 주문번호에 들어감) */
  seriesId: z.string().nullable().default(null),
  /** 다음 결제일부터 바뀔 요금제 */
  pendingPlan: planIdSchema.nullable().default(null),
  checkout: checkoutSchema.nullable().default(null),
  charge: chargeAttemptSchema.nullable().default(null),
  lock: z.object({ token: z.string(), at: isoDateTimeSchema }).nullable().default(null),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type BillingAccount = z.infer<typeof billingAccountSchema>;

/** 바꿀 수 있는 칸 (shopId·customerKey·createdAt 은 바꾸지 않는다) */
export type BillingAccountPatch = Partial<
  Omit<BillingAccount, "shopId" | "customerKey" | "createdAt" | "updatedAt" | "lock">
>;

/** subscriptions.billingKeyRef 에 넣는 값 (빌링키가 있는 곳의 참조. 비밀값 아님) */
export function billingKeyRefFor(shopId: string, keyVersion: number): string {
  return `billingAccounts/${shopId}#${keyVersion}`;
}

/** 토스가 가린 카드 번호 → 끝 4자리 */
export function cardTail(masked: string): string {
  return masked.replace(/[^0-9*]/g, "").slice(-4);
}
