import type { PlanId } from "@/lib/types";
import type { BillingActionFlags } from "./rules";

/**
 * 화면(브라우저)과 /api/billing/* 가 주고받는 값의 모양 (순수 타입, 클라이언트에서 import 가능).
 */

/** POST /api/billing/checkout 응답의 checkout — 토스 결제창(requestBillingAuth)에 넘길 값 */
export interface CheckoutStart {
  /** 토스 클라이언트 키 (공개돼도 되는 값) */
  clientKey: string;
  /** 이 가게의 토스 구매자 키 (원장님 본인에게만 보냄) */
  customerKey: string;
  successUrl: string;
  failUrl: string;
  customerName?: string;
  customerEmail?: string;
}

/** POST /api/billing/confirm 성공 응답의 status */
export type ConfirmStatus = "paid" | "card_updated" | "pending";

// ── /dashboard/billing 화면에 보내는 값 (view.ts 가 만든다. 비밀값·메모 없음) ──

export type Tone = "success" | "warning" | "danger" | "neutral" | "info";

export interface BillingPlanView {
  id: PlanId;
  name: string;
  summary: string;
  /** "월 70,000원" 또는 "가격 준비 중" */
  priceLabel: string;
  highlights: string[];
  includesManagerVisit: boolean;
  /** 카드로 결제할 수 있는 요금제인지 (가격·결제 준비) */
  purchasable: boolean;
  isCurrent: boolean;
  /** 다음 결제일부터 바뀔 요금제 */
  isPending: boolean;
}

export interface BillingCurrentView {
  plan: PlanId;
  planName: string;
  statusLabel: string;
  statusTone: Tone;
  /** card = 카드 자동결제, manual = 매니저 수동 */
  provider: "card" | "manual";
  usable: boolean;
  nextBillingLabel: string | null;
  periodEndLabel: string | null;
  /** 해지 예약됨 (기간 끝까지 이용) */
  cancelScheduled: boolean;
  pastDue: boolean;
  graceEndLabel: string | null;
  pendingPlanName: string | null;
  card: { company: string; numberTail: string } | null;
  /** 수동 구독 기간이 지남 (매니저 확인 필요) */
  manualPeriodOver: boolean;
}

export interface BillingPaymentView {
  id: string;
  dateLabel: string;
  planName: string;
  amountLabel: string;
  statusLabel: string;
  statusTone: Tone;
  methodLabel: string;
  failureMessage: string | null;
}

export interface BillingPageData {
  shopId: string;
  viewer: "owner" | "manager";
  cardBilling: boolean;
  testMode: boolean;
  current: BillingCurrentView | null;
  plans: BillingPlanView[];
  payments: BillingPaymentView[];
  actions: BillingActionFlags;
  /** 결과 확인이 필요한 첫 결제가 있으면 그 checkout id (원장님 본인 것) */
  openCheckoutId: string | null;
}

