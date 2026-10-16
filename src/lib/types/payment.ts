import { z } from "zod";
import { isoDateTimeSchema, planIdSchema } from "./common";
import { paymentProviderSchema } from "./subscription";

/** payments/{id} — 결제 한 건. 결과는 서버가 PG 에 다시 조회해서 확인한 뒤에만 기록한다. */
export const PAYMENT_STATUSES = ["pending", "paid", "failed", "canceled", "refunded"] as const;
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const paymentSchema = z.object({
  id: z.string().min(1),
  shopId: z.string().min(1),
  plan: planIdSchema,
  /** 원 단위 */
  amount: z.number().int().nonnegative(),
  currency: z.literal("KRW").default("KRW"),
  status: paymentStatusSchema,
  provider: paymentProviderSchema,
  /** card = 카드 정기결제, transfer = 계좌이체(수동), manual = 기타 수동 기록 */
  method: z.enum(["card", "transfer", "manual"]),
  /** 우리 쪽 주문 번호 (PG 에 보내는 orderId) */
  orderId: z.string().min(1),
  /** PG 결제 키 (paymentKey 등) */
  pgPaymentId: z.string().nullable().default(null),
  paidAt: isoDateTimeSchema.nullable().default(null),
  failureCode: z.string().nullable().default(null),
  failureMessage: z.string().nullable().default(null),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type Payment = z.infer<typeof paymentSchema>;
export type NewPaymentInput = Omit<z.input<typeof paymentSchema>, "id" | "createdAt" | "updatedAt">;
