import { PLAN_ORDER } from "@/config/plans";
import type { PlanId } from "@/lib/types";
import type { BillingDeps } from "./deps";

/**
 * 지금 카드 결제를 받을 수 있는지 (토스 키·암호화 열쇠·가격이 모두 있어야 한다).
 * 하나라도 없으면 "결제 준비 중" → 매니저가 계좌이체를 확인하고 수동으로 켠다 (mvp-spec "PG 심사가 늦어지면").
 */

export type BillingMissing = "toss_keys" | "encryption_key" | "prices";

export interface BillingAvailability {
  /** 카드 정기결제를 받을 수 있으면 true */
  cardBilling: boolean;
  /** 시험 결제 키 (실제로 돈이 나가지 않음) */
  testMode: boolean;
  /** 없는 것 (화면 안내·기록용. 비밀값은 들어가지 않음) */
  missing: BillingMissing[];
  /** 가격이 정해져서 결제할 수 있는 요금제 */
  purchasablePlans: PlanId[];
}

export function billingAvailability(deps: Pick<BillingDeps, "toss" | "clientKey" | "encryptionKey" | "priceOf" | "testMode">): BillingAvailability {
  const missing: BillingMissing[] = [];
  if (!deps.toss || !deps.clientKey) missing.push("toss_keys");
  if (!deps.encryptionKey) missing.push("encryption_key");
  const purchasablePlans = PLAN_ORDER.filter((plan) => deps.priceOf(plan) !== null);
  if (purchasablePlans.length === 0) missing.push("prices");
  const cardBilling = missing.length === 0;
  return {
    cardBilling,
    testMode: cardBilling && deps.testMode,
    missing,
    purchasablePlans: cardBilling ? purchasablePlans : [],
  };
}
