import { beforeEach, describe, expect, it, vi } from "vitest";
import { isSubscriptionUsable } from "@/lib/types";

/**
 * 정기결제 예약 작업 테스트 (Firestore 대신 메모리 저장소, 토스 대신 가짜).
 * 핵심: 몇 번을 돌려도 한 기간에 한 번만 결제, 해지한 구독은 결제하지 않음, 재시도·유예·해지 일정.
 */
vi.mock("@/lib/db", async () => (await import("./testing/memoryStore")).memory.db);
vi.mock("@/lib/billing/accountStore", async () => (await import("./testing/memoryStore")).memory.accountStore);
vi.mock("@/lib/revalidate", () => ({ revalidateShopPages: vi.fn() }));

const { memory, createFakeToss, createTestDeps, TEST_PRICES } = await import("./testing/memoryStore");
const { BILLING_KEY_PLAIN, owner, seedCardAccount, seedShop, seedSubscription } = await import("./testing/fixtures");
const { isAuthorizedCronRequest, runBillingCron } = await import("./cron");
const { cancelSubscription, schedulePlanChange } = await import("./actions");

const PERIOD_END = "2026-11-16T06:00:00.000Z"; // 11/16 15:00 KST
const DUE_MORNING = new Date("2026-11-16T01:00:00.000Z"); // 11/16 10:00 KST (결제일 아침)

let toss: ReturnType<typeof createFakeToss>;
let clock: { now: Date };
let deps: ReturnType<typeof createTestDeps>;
const ownerA = owner("modf-owner-a");

function at(date: Date) {
  clock.now = date;
}
function days(n: number) {
  return new Date(DUE_MORNING.getTime() + n * 24 * 60 * 60 * 1000);
}

beforeEach(() => {
  memory.reset();
  toss = createFakeToss();
  clock = { now: DUE_MORNING };
  memory.setClock(() => clock.now);
  deps = createTestDeps(toss.api, clock);
  seedShop("modf-shop-a", ownerA, "lite");
  seedSubscription("modf-shop-a", { plan: "lite", status: "active", currentPeriodEnd: PERIOD_END, nextBillingAt: PERIOD_END });
  seedCardAccount("modf-shop-a", deps);
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("정기결제 (runBillingCron)", () => {
  it("결제일이 된 구독을 서버 설정 금액으로 한 번 결제하고, 다시 돌려도 또 결제하지 않는다", async () => {
    const first = await runBillingCron(deps);
    expect(first.charged).toBe(1);
    expect(toss.chargeCalls).toHaveLength(1);
    expect(toss.chargeCalls[0]).toMatchObject({
      billingKey: BILLING_KEY_PLAIN,
      customerKey: "ck_modf-shop-a",
      amount: TEST_PRICES.lite,
      orderId: "r_seriesAAAAAAAAAAAAAAAAAAAA_20261116_1",
    });

    const sub = memory.subscriptions.get("modf-shop-a")!;
    expect(sub.status).toBe("active");
    expect(sub.currentPeriodEnd).toBe("2026-12-16T06:00:00.000Z");
    expect(sub.nextBillingAt).toBe("2026-12-16T06:00:00.000Z");
    const payments = [...memory.payments.values()];
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ status: "paid", amount: TEST_PRICES.lite, provider: "toss", method: "card", pgPaymentId: expect.any(String) });

    const again = await runBillingCron(deps);
    expect(again.charged).toBe(0);
    expect(toss.chargeCalls).toHaveLength(1);
    at(days(1));
    await runBillingCron(deps);
    expect(toss.chargeCalls).toHaveLength(1);
  });

  it("동시에 두 번 돌아도 한 번만 결제한다 (가게 잠금)", async () => {
    const [a, b] = await Promise.all([runBillingCron(deps), runBillingCron(deps)]);
    expect(a.charged + b.charged).toBe(1);
    expect(toss.chargeCalls).toHaveLength(1);
    expect(memory.payments.size).toBe(1);
  });

  it("결제는 됐는데 응답을 못 받았으면 다음 실행에서 같은 주문번호로 확인한다 (두 번 결제 안 됨)", async () => {
    toss.chargeButLoseResponse();
    const first = await runBillingCron(deps);
    expect(first.pending).toBe(1);
    expect(memory.subscriptions.get("modf-shop-a")!.nextBillingAt).toBe(PERIOD_END); // 아직 그대로
    expect([...memory.payments.values()][0].status).toBe("pending");

    at(new Date(DUE_MORNING.getTime() + 60_000));
    const second = await runBillingCron(deps);
    expect(second.charged).toBe(1);
    expect(toss.chargeCalls.map((c) => c.orderId)).toEqual([
      "r_seriesAAAAAAAAAAAAAAAAAAAA_20261116_1",
      "r_seriesAAAAAAAAAAAAAAAAAAAA_20261116_1",
    ]);
    expect(toss.approved.size).toBe(1);
    expect(memory.payments.size).toBe(1);
    expect([...memory.payments.values()][0].status).toBe("paid");
  });

  it("결과를 모른 채 10분이 지나면 토스에 조회: 결제 안 됐으면 그때 새 주문번호로", async () => {
    toss.onCharge(() => ({ ok: false, kind: "unknown", code: "NETWORK_ERROR", message: "", httpStatus: null }));
    await runBillingCron(deps);
    expect(toss.approved.size).toBe(0);

    toss.onCharge((input) => ({
      ok: true,
      data: { paymentKey: `pk_${input.orderId}`, orderId: input.orderId, status: "DONE", totalAmount: input.amount, approvedAt: null },
    }));
    at(new Date(DUE_MORNING.getTime() + 11 * 60_000));
    const summary = await runBillingCron(deps);
    expect(summary.charged).toBe(1);
    expect(toss.chargeCalls.map((c) => c.orderId)).toEqual([
      "r_seriesAAAAAAAAAAAAAAAAAAAA_20261116_1",
      "r_seriesAAAAAAAAAAAAAAAAAAAA_20261116_2",
    ]);
    const statuses = [...memory.payments.values()].map((p) => [p.orderId.slice(-1), p.status, p.failureCode]);
    expect(statuses).toEqual([
      ["1", "failed", "NOT_CHARGED"],
      ["2", "paid", null],
    ]);
  });

  it("카드 거절 → 결제 확인 필요(past_due) → 1·3·5일 뒤 재시도 → 유예 기간(7일)이 끝나면 해지, 그 뒤로는 결제하지 않음", async () => {
    toss.onCharge(() => ({ ok: false, kind: "declined", code: "REJECT_CARD_PAYMENT", message: "", httpStatus: 403 }));

    await runBillingCron(deps);
    let sub = memory.subscriptions.get("modf-shop-a")!;
    expect(sub.status).toBe("past_due");
    expect(sub.pastDueSince).toBe(DUE_MORNING.toISOString());
    expect(sub.nextBillingAt).toBe(days(1).toISOString());
    expect(isSubscriptionUsable(sub, DUE_MORNING)).toBe(true); // 유예 기간에는 그대로 이용

    await runBillingCron(deps); // 같은 날 다시 → 재시도 날이 아님
    expect(toss.chargeCalls).toHaveLength(1);

    for (const [day, next] of [
      [1, 3],
      [3, 5],
      [5, 7],
    ]) {
      at(days(day));
      await runBillingCron(deps);
      sub = memory.subscriptions.get("modf-shop-a")!;
      expect(sub.status).toBe("past_due");
      expect(sub.nextBillingAt).toBe(days(next).toISOString());
    }
    expect(toss.chargeCalls.map((c) => c.orderId.split("_").pop())).toEqual(["1", "2", "3", "4"]);

    at(days(7));
    const summary = await runBillingCron(deps);
    expect(summary.canceled).toBe(1);
    sub = memory.subscriptions.get("modf-shop-a")!;
    expect(sub.status).toBe("canceled");
    expect(sub.nextBillingAt).toBeNull();
    expect(isSubscriptionUsable(sub, days(7))).toBe(false);
    expect(toss.chargeCalls).toHaveLength(4); // 해지할 때는 결제하지 않음

    at(days(40));
    await runBillingCron(deps);
    expect(toss.chargeCalls).toHaveLength(4);
  });

  it("원장님이 해지하면 결제일이 돼도 결제하지 않고, 기간 끝까지는 이용할 수 있다", async () => {
    at(new Date("2026-11-01T00:00:00.000Z"));
    await cancelSubscription(ownerA, memory.shops.get("modf-shop-a")!, deps);
    let sub = memory.subscriptions.get("modf-shop-a")!;
    expect(sub).toMatchObject({ status: "canceled", cancelAtPeriodEnd: true, nextBillingAt: null, currentPeriodEnd: PERIOD_END });
    expect(isSubscriptionUsable(sub, new Date("2026-11-10T00:00:00.000Z"))).toBe(true);

    at(DUE_MORNING);
    await runBillingCron(deps);
    at(days(3));
    await runBillingCron(deps);
    expect(toss.chargeCalls).toHaveLength(0);
    sub = memory.subscriptions.get("modf-shop-a")!;
    expect(isSubscriptionUsable(sub, days(1))).toBe(false);
  });

  it("요금제 변경 예약 → 다음 결제에서 새 요금제 금액으로 결제하고 요금제(가게 plan 포함)를 바꾼다", async () => {
    at(new Date("2026-11-01T00:00:00.000Z"));
    await schedulePlanChange(ownerA, memory.shops.get("modf-shop-a")!, "standard", deps);
    expect(memory.accounts.get("modf-shop-a")!.pendingPlan).toBe("standard");
    expect(memory.subscriptions.get("modf-shop-a")!.plan).toBe("lite"); // 지금 기간은 그대로

    at(DUE_MORNING);
    await runBillingCron(deps);
    expect(toss.chargeCalls[0].amount).toBe(TEST_PRICES.standard);
    expect(memory.subscriptions.get("modf-shop-a")!.plan).toBe("standard");
    expect(memory.shops.get("modf-shop-a")!.plan).toBe("standard");
    expect(memory.accounts.get("modf-shop-a")!.pendingPlan).toBeNull();
  });

  it("가격이 정해지지 않은 요금제는 결제하지 않는다", async () => {
    deps = createTestDeps(toss.api, clock, { priceOf: () => null });
    const summary = await runBillingCron(deps);
    expect(summary.cardBillingOff).toBe(true);
    expect(toss.chargeCalls).toHaveLength(0);
    expect(memory.subscriptions.get("modf-shop-a")!.status).toBe("active");
  });

  it("우리 쪽 설정 오류(시크릿 키 등)는 원장님을 연체로 바꾸지 않고, 다음 실행에서 새 주문번호로 다시 해 본다", async () => {
    toss.onCharge(() => ({ ok: false, kind: "config", code: "UNAUTHORIZED_KEY", message: "", httpStatus: 401 }));
    const summary = await runBillingCron(deps);
    expect(summary.configErrors).toBe(1);
    expect(memory.subscriptions.get("modf-shop-a")!.status).toBe("active");

    toss.onCharge((input) => ({
      ok: true,
      data: { paymentKey: "pk", orderId: input.orderId, status: "DONE", totalAmount: input.amount, approvedAt: null },
    }));
    at(days(1));
    expect((await runBillingCron(deps)).charged).toBe(1);
    expect(toss.chargeCalls.map((c) => c.orderId.split("_").pop())).toEqual(["1", "2"]);
  });

  it("수동 구독은 결제하지 않고, 기간 끝 + 7일이 지나면 해지한다 (기간이 없으면 그대로)", async () => {
    const ownerB = owner("modf-owner-b");
    const ownerC = owner("modf-owner-c");
    seedShop("modf-shop-b", ownerB);
    seedShop("modf-shop-c", ownerC);
    seedSubscription("modf-shop-b", { status: "manual", provider: "manual", currentPeriodEnd: "2026-11-08T15:00:00.000Z", nextBillingAt: null });
    seedSubscription("modf-shop-c", { status: "manual", provider: "manual", currentPeriodEnd: null, nextBillingAt: null });

    at(days(-1)); // 11/15 10:00 KST: 기간 끝(11/9 0시) + 7일 = 11/16 0시 전
    expect((await runBillingCron(deps)).manualExpired).toBe(0);

    at(DUE_MORNING);
    const summary = await runBillingCron(deps);
    expect(summary.manualExpired).toBe(1);
    expect(memory.subscriptions.get("modf-shop-b")!.status).toBe("canceled");
    expect(memory.subscriptions.get("modf-shop-c")!.status).toBe("manual");
    expect(toss.chargeCalls.every((c) => c.customerKey === "ck_modf-shop-a")).toBe(true);
  });

  it("남은 시간이 없으면 다음 실행으로 넘긴다", async () => {
    const summary = await runBillingCron(deps, { budgetMs: -1 });
    expect(summary.deferred).toBe(1);
    expect(toss.chargeCalls).toHaveLength(0);
  });
});

describe("isAuthorizedCronRequest (Bearer CRON_SECRET)", () => {
  it("정확히 맞을 때만 통과", () => {
    expect(isAuthorizedCronRequest("Bearer s3cret-value", "s3cret-value")).toBe(true);
    expect(isAuthorizedCronRequest("Bearer wrong", "s3cret-value")).toBe(false);
    expect(isAuthorizedCronRequest("s3cret-value", "s3cret-value")).toBe(false);
    expect(isAuthorizedCronRequest("Bearer s3cret-value ", "s3cret-value")).toBe(false);
    expect(isAuthorizedCronRequest(null, "s3cret-value")).toBe(false);
  });
  it("비밀값이 설정되지 않았으면 언제나 거절", () => {
    expect(isAuthorizedCronRequest("Bearer ", null)).toBe(false);
    expect(isAuthorizedCronRequest("Bearer null", null)).toBe(false);
  });
});
