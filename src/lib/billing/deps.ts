import "server-only";
import { PLANS } from "@/config/plans";
import { getAppUrl, getTossKeys } from "@/lib/env";
import type { PlanId } from "@/lib/types";
import { loadEncryptionKey } from "./crypto";
import { createTossClient } from "./toss/client";
import type { TossApi } from "./toss/types";

/**
 * 결제 기능이 바깥에서 받아 쓰는 것들. 테스트에서는 가짜로 바꿔 넣는다.
 * (지금 시각, 토스 API, 가격, 암호화 열쇠, 서비스 주소)
 */
export interface BillingDeps {
  now: () => Date;
  /** 토스 시크릿 키가 없으면 null */
  toss: TossApi | null;
  /** 결제창용 클라이언트 키 (공개돼도 되는 값). 없으면 null */
  clientKey: string | null;
  /** test_ 키면 true (실제로 돈이 나가지 않음) */
  testMode: boolean;
  /** 요금제 월 가격(원). 정하지 않았으면 null → 결제 불가 */
  priceOf: (plan: PlanId) => number | null;
  /** 빌링키 암호화 열쇠. 없으면 null → 카드 결제 불가 */
  encryptionKey: Buffer | null;
  appUrl: string;
}

/**
 * src/config/plans.ts 의 월 가격. 가격은 두 분이 정할 값이라 여기서 만들지 않는다.
 * 카드 최소 결제 금액(100원)보다 작거나 정수가 아니면 설정 실수로 보고 null.
 */
export function configuredPrice(plan: PlanId): number | null {
  const price = PLANS[plan].monthlyPrice;
  if (typeof price !== "number" || !Number.isInteger(price) || price < 100) return null;
  return price;
}

export function defaultBillingDeps(): BillingDeps {
  const { clientKey, secretKey } = getTossKeys();
  return {
    now: () => new Date(),
    toss: secretKey ? createTossClient({ secretKey }) : null,
    clientKey,
    testMode: Boolean(secretKey?.startsWith("test_") || clientKey?.startsWith("test_")),
    priceOf: configuredPrice,
    encryptionKey: loadEncryptionKey(),
    appUrl: getAppUrl(),
  };
}
