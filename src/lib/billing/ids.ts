import { createHash, randomBytes } from "node:crypto";
import { kstDate } from "@/lib/utils/time";

/**
 * 결제에 쓰는 id 만들기.
 *
 * - customerKey: 토스에 보내는 "구매자 id". 빌링키와 짝이라서 짐작할 수 없는 무작위 값이어야 한다
 *   (토스 문서: 이메일·전화번호·순번 금지, 영문·숫자·-_=.@ 2~50자).
 * - orderId: 결제 한 건의 주문번호 (영문·숫자·-_ 6~64자). 같은 결제를 다시 보내도 두 번 결제되지 않게
 *   "무엇을 위한 몇 번째 시도인지"로 정해지는 값으로 만든다 → 토스 멱등키(Idempotency-Key)로도 쓴다.
 */

export const CUSTOMER_KEY_PATTERN = /^[A-Za-z0-9\-_=.@]{2,50}$/;
export const ORDER_ID_PATTERN = /^[A-Za-z0-9_-]{6,64}$/;
/** 카드 등록 한 번(checkout)의 id */
export const CHECKOUT_ID_PATTERN = /^[A-Za-z0-9_-]{20,40}$/;

/** 무작위 구매자 키. 예: "ck_Xb3...". 35자 */
export function newCustomerKey(): string {
  return `ck_${randomBytes(24).toString("base64url")}`;
}

/** 카드 등록 한 번의 id (24자, 짐작할 수 없음) */
export function newCheckoutId(): string {
  return randomBytes(18).toString("base64url");
}

/** 잠금 표 (누가 잠갔는지) */
export function newLockToken(): string {
  return randomBytes(12).toString("base64url");
}

/** 첫 결제 주문번호: 카드 등록(checkout) 한 번 + 시도 번호 */
export function firstOrderId(checkoutId: string, attempt: number): string {
  return assertOrderId(`f_${checkoutId}_${attempt}`);
}

/**
 * 정기결제 주문번호: 구독 묶음(seriesId) + 결제 기간 시작일(한국 날짜) + 시도 번호.
 * seriesId 는 구독을 새로 시작할 때마다 바뀌어서, 해지 뒤 다시 가입해도 예전 주문번호와 겹치지 않는다.
 */
export function renewalOrderId(seriesId: string, periodStartIso: string, attempt: number): string {
  const day = kstDate(new Date(periodStartIso)).replace(/-/g, "");
  return assertOrderId(`r_${safeSeries(seriesId)}_${day}_${attempt}`);
}

/** seriesId 가 주문번호에 쓸 수 없는 글자를 가지면(예전 데이터) 해시로 바꾼다 */
function safeSeries(seriesId: string): string {
  if (/^[A-Za-z0-9_-]{8,32}$/.test(seriesId)) return seriesId;
  return createHash("sha256").update(seriesId).digest("hex").slice(0, 24);
}

function assertOrderId(orderId: string): string {
  if (!ORDER_ID_PATTERN.test(orderId)) throw new Error("[billing] 주문번호 모양이 맞지 않아요.");
  return orderId;
}

/** 빌링키 발급 요청의 멱등키 (authKey 원문은 남기지 않고 해시만) */
export function issueIdempotencyKey(authKey: string): string {
  return `issue_${createHash("sha256").update(authKey).digest("hex")}`;
}
