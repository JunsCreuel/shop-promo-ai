import { describe, expect, it } from "vitest";
import { NO_ACTIONS, billingActionsFor, type SubscriptionFacts } from "./rules";

const now = new Date("2026-10-16T01:00:00.000Z");
const future = "2026-11-16T01:00:00.000Z";
const past = "2026-10-01T01:00:00.000Z";

function sub(over: Partial<SubscriptionFacts>): SubscriptionFacts {
  return {
    plan: "lite",
    status: "active",
    provider: "toss",
    currentPeriodEnd: future,
    cancelAtPeriodEnd: false,
    nextBillingAt: future,
    pastDueSince: null,
    ...over,
  };
}

const base = { hasCard: true, cardBilling: true, viewer: "owner" as const, now };

describe("billingActionsFor", () => {
  it("구독이 없으면 시작만", () => {
    expect(billingActionsFor({ ...base, subscription: null })).toEqual({ ...NO_ACTIONS, canSubscribe: true });
  });
  it("결제 준비 전이면 시작할 수 없다", () => {
    expect(billingActionsFor({ ...base, cardBilling: false, subscription: null }).canSubscribe).toBe(false);
  });
  it("카드 구독 중: 요금제 변경·카드 변경·해지", () => {
    expect(billingActionsFor({ ...base, subscription: sub({}) })).toEqual({
      canSubscribe: false,
      canChangePlan: true,
      canCancel: true,
      canResume: false,
      canUpdateCard: true,
    });
  });
  it("결제 준비가 꺼져도 해지는 할 수 있다", () => {
    expect(billingActionsFor({ ...base, cardBilling: false, subscription: sub({}) }).canCancel).toBe(true);
  });
  it("해지 예약(기간 남음): 해지 취소만", () => {
    const flags = billingActionsFor({ ...base, subscription: sub({ status: "canceled", cancelAtPeriodEnd: true, nextBillingAt: null }) });
    expect(flags).toEqual({ ...NO_ACTIONS, canResume: true });
  });
  it("해지 후 기간이 끝났으면 새로 시작", () => {
    const flags = billingActionsFor({ ...base, subscription: sub({ status: "canceled", cancelAtPeriodEnd: true, currentPeriodEnd: past }) });
    expect(flags).toEqual({ ...NO_ACTIONS, canSubscribe: true });
  });
  it("연체: 카드 변경·해지", () => {
    const flags = billingActionsFor({ ...base, subscription: sub({ status: "past_due", currentPeriodEnd: past }) });
    expect(flags).toEqual({ ...NO_ACTIONS, canCancel: true, canUpdateCard: true });
  });
  it("수동 구독: 원장님이 할 수 있는 일 없음 (매니저에게)", () => {
    expect(billingActionsFor({ ...base, subscription: sub({ status: "manual", provider: "manual", nextBillingAt: null }) })).toEqual(NO_ACTIONS);
  });
  it("매니저는 언제나 보기만", () => {
    expect(billingActionsFor({ ...base, viewer: "manager", subscription: null })).toEqual(NO_ACTIONS);
    expect(billingActionsFor({ ...base, viewer: "manager", subscription: sub({}) })).toEqual(NO_ACTIONS);
  });
});
