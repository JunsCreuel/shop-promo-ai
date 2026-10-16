/**
 * 토스페이먼츠 자동결제(빌링) API 에서 우리가 쓰는 값의 모양.
 * 문서: https://docs.tosspayments.com/guides/v2/billing/integration , https://docs.tosspayments.com/reference
 */

/** 빌링키 발급 결과 (카드 번호는 토스가 가린 값만 온다) */
export interface TossBillingKey {
  billingKey: string;
  customerKey: string;
  /** 예: "현대" */
  cardCompany: string;
  /** 토스가 가린 카드 번호. 예: "43301234****123*" — 끝 4자리만 남겨 저장한다 */
  cardNumberMasked: string;
  /** "신용" / "체크" ... */
  cardType: string;
}

/** 승인된 결제 (Payment 객체 중 필요한 값) */
export interface TossPayment {
  paymentKey: string;
  orderId: string;
  /** DONE = 결제 완료 */
  status: string;
  totalAmount: number;
  approvedAt: string | null;
}

/**
 * 실패 종류
 * - declined: 카드사·토스가 거절 (잔액 부족, 정지 카드 등). 같은 주문번호로 다시 보내지 않는다.
 * - unknown: 결과를 모름 (네트워크 끊김, 시간 초과, 토스 서버 오류, 처리 중). 같은 주문번호·멱등키로 다시 확인한다.
 * - config: 우리 쪽 설정 문제 (시크릿 키 틀림, 자동결제 계약 없음 등). 원장님 탓이 아니므로 연체로 바꾸지 않는다.
 */
export type TossFailureKind = "declined" | "unknown" | "config";

export interface TossFailure {
  ok: false;
  kind: TossFailureKind;
  /** 토스 오류 코드 (네트워크 문제는 NETWORK_ERROR / TIMEOUT) */
  code: string;
  /** 토스가 준 오류 문장 (짧게 자름). 원장님께 그대로 보여 주지 말고 messages.ts 로 바꿔서 보여 준다 */
  message: string;
  httpStatus: number | null;
}

export type TossResult<T> = { ok: true; data: T } | TossFailure;

export interface TossChargeInput {
  billingKey: string;
  customerKey: string;
  /** 원 단위. 언제나 서버 설정(src/config/plans.ts)에서 온 값 */
  amount: number;
  orderId: string;
  orderName: string;
  customerEmail?: string;
  customerName?: string;
}

/** 우리가 쓰는 토스 API 세 가지. 테스트에서는 가짜로 바꿔 끼운다. */
export interface TossApi {
  /** 카드 등록창에서 받은 authKey 로 빌링키 발급 */
  issueBillingKey(input: { authKey: string; customerKey: string }): Promise<TossResult<TossBillingKey>>;
  /** 빌링키로 결제 (멱등키 = orderId) */
  chargeBillingKey(input: TossChargeInput): Promise<TossResult<TossPayment>>;
  /** 주문번호로 승인된 결제 찾기. 없으면 data: null */
  findPaymentByOrderId(orderId: string): Promise<TossResult<TossPayment | null>>;
}
