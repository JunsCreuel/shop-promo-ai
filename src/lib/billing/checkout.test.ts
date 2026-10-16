import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";

/**
 * 카드 등록 → 첫 결제 흐름 테스트 (메모리 저장소 + 가짜 토스).
 */
vi.mock("@/lib/db", async () => (await import("./testing/memoryStore")).memory.db);
vi.mock("@/lib/billing/accountStore", async () => (await import("./testing/memoryStore")).memory.accountStore);
vi.mock("@/lib/revalidate", () => ({ revalidateShopPages: vi.fn() }));

const { memory, createFakeToss, createTestDeps, TEST_PRICES } = await import("./testing/memoryStore");
const { owner, seedCardAccount, seedShop, seedSubscription } = await import("./testing/fixtures");
const { confirmCheckout, startCheckout } = await import("./checkout");
const { resumeSubscription, cancelSubscription } = await import("./actions");
const { loadBillingPageData } = await import("./view");

const NOW = new Date("2026-10-16T06:00:00.000Z"); // 10/16 15:00 KST
let toss: ReturnType<typeof createFakeToss>;
let clock: { now: Date };
let deps: ReturnType<typeof createTestDeps>;
const ownerA = owner("modf-owner-a");
const ownerB = owner("modf-owner-b");

function shopA() {
  return memory.shops.get("modf-shop-a")!;
}

/** 카드 등록창을 열고(서버) 토스가 성공 주소로 돌려보낸 값 */
async function startAndReturn(plan: "lite" | "standard" | "premium" = "standard") {
  const start = await startCheckout(ownerA, shopA(), { purpose: "subscribe", plan }, deps);
  const url = new URL(start.successUrl);
  return { start, checkoutId: url.searchParams.get("checkout")!, customerKey: start.customerKey, authKey: "auth_from_toss" };
}

beforeEach(() => {
  memory.reset();
  toss = createFakeToss();
  clock = { now: NOW };
  memory.setClock(() => clock.now);
  deps = createTestDeps(toss.api, clock);
  seedShop("modf-shop-a", ownerA, "lite");
  seedShop("modf-shop-b", ownerB, "lite");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("startCheckout", () => {
  it("결제창에 필요한 값만 돌려준다 (금액·빌링키 없음), customerKey 는 가게마다 무작위", async () => {
    const { start, checkoutId } = await startAndReturn();
    expect(start.clientKey).toBe("test_ck_dummy");
    expect(start.customerKey).toMatch(/^ck_[A-Za-z0-9_-]{20,}$/);
    expect(start.successUrl).toBe(`http://localhost:3000/dashboard/billing/success?checkout=${checkoutId}`);
    expect(start.failUrl).toContain("/dashboard/billing?card=fail");
    expect(JSON.stringify(start)).not.toMatch(/amount|billingKey|2200/);
    const other = await startCheckout(ownerB, memory.shops.get("modf-shop-b")!, { purpose: "subscribe", plan: "lite" }, deps);
    expect(other.customerKey).not.toBe(start.customerKey);
  });

  it("결제 준비 전(가격 없음·키 없음)이면 503", async () => {
    const noPrice = createTestDeps(toss.api, clock, { priceOf: () => null });
    await expect(startCheckout(ownerA, shopA(), { purpose: "subscribe", plan: "lite" }, noPrice)).rejects.toMatchObject({ status: 503 });
    const noKeys = createTestDeps(toss.api, clock, { toss: null });
    await expect(startCheckout(ownerA, shopA(), { purpose: "subscribe", plan: "lite" }, noKeys)).rejects.toMatchObject({ status: 503 });
    const noEnc = createTestDeps(toss.api, clock, { encryptionKey: null });
    await expect(startCheckout(ownerA, shopA(), { purpose: "subscribe", plan: "lite" }, noEnc)).rejects.toMatchObject({ status: 503 });
  });

  it("이미 이용 중이면 새로 시작할 수 없다 (409)", async () => {
    seedSubscription("modf-shop-a", { status: "manual", provider: "manual" });
    await expect(startCheckout(ownerA, shopA(), { purpose: "subscribe", plan: "lite" }, deps)).rejects.toMatchObject({ status: 409 });
  });
});

describe("confirmCheckout (카드 등록 → 첫 결제)", () => {
  it("빌링키 발급 → 암호화 저장 → 서버 설정 금액으로 첫 결제 → 구독·결제·가게 요금제 기록", async () => {
    const r = await startAndReturn("standard");
    const result = await confirmCheckout(ownerA, shopA(), r, deps);
    expect(result.status).toBe("paid");

    expect(toss.issueCalls).toEqual([{ authKey: "auth_from_toss", customerKey: r.customerKey }]);
    expect(toss.chargeCalls).toHaveLength(1);
    expect(toss.chargeCalls[0]).toMatchObject({
      amount: TEST_PRICES.standard,
      customerKey: r.customerKey,
      billingKey: `bk_secret_${r.customerKey}`,
      orderId: `f_${r.checkoutId}_1`,
    });

    const sub = memory.subscriptions.get("modf-shop-a")!;
    expect(sub).toMatchObject({
      plan: "standard",
      status: "active",
      provider: "toss",
      currentPeriodEnd: "2026-11-16T06:00:00.000Z",
      nextBillingAt: "2026-11-16T06:00:00.000Z",
      customerKey: null,
      billingKeyRef: "billingAccounts/modf-shop-a#1",
    });
    expect(shopA().plan).toBe("standard");
    const payment = [...memory.payments.values()][0];
    expect(payment).toMatchObject({ status: "paid", amount: TEST_PRICES.standard, plan: "standard", orderId: `f_${r.checkoutId}_1` });

    // 빌링키 원문은 어디에도 저장되지 않는다
    const account = memory.accounts.get("modf-shop-a")!;
    expect(account.billingKeyCipher).toMatch(/^v1\./);
    const everything = JSON.stringify([...memory.accounts.values(), ...memory.subscriptions.values(), ...memory.payments.values()]);
    expect(everything).not.toContain(`bk_secret_${r.customerKey}`);
    expect(account.card).toEqual({ company: "현대", numberTail: "123*", cardType: "신용" });
    expect(account.seriesId).toBe(r.checkoutId);
  });

  it("같은 확인을 여러 번 불러도(새로고침) 한 번만 결제한다", async () => {
    const r = await startAndReturn();
    await confirmCheckout(ownerA, shopA(), r, deps);
    const again = await confirmCheckout(ownerA, shopA(), r, deps);
    const withoutKeys = await confirmCheckout(ownerA, shopA(), { checkoutId: r.checkoutId }, deps);
    expect(again.status).toBe("paid");
    expect(withoutKeys.status).toBe("paid");
    expect(toss.issueCalls).toHaveLength(1);
    expect(toss.chargeCalls).toHaveLength(1);
    expect(memory.payments.size).toBe(1);
  });

  it("customerKey 가 다르면 거절하고 카드 등록·결제를 하지 않는다", async () => {
    const r = await startAndReturn();
    await expect(confirmCheckout(ownerA, shopA(), { ...r, customerKey: "ck_attacker_value" }, deps)).rejects.toMatchObject({ status: 400 });
    expect(toss.issueCalls).toHaveLength(0);
    expect(toss.chargeCalls).toHaveLength(0);
  });

  it("checkout 을 시작한 원장님이 아니면 403, 모르는 checkout 이면 404", async () => {
    const r = await startAndReturn();
    await expect(confirmCheckout(ownerB, shopA(), r, deps)).rejects.toMatchObject({ status: 403 });
    await expect(confirmCheckout(ownerA, shopA(), { ...r, checkoutId: "x".repeat(24) }, deps)).rejects.toMatchObject({ status: 404 });
    // 다른 가게의 checkout id 로는 이 가게를 결제할 수 없다
    await expect(confirmCheckout(ownerB, memory.shops.get("modf-shop-b")!, r, deps)).rejects.toMatchObject({ status: 404 });
    expect(toss.chargeCalls).toHaveLength(0);
  });

  it("30분이 지나면 만료", async () => {
    const r = await startAndReturn();
    clock.now = new Date(NOW.getTime() + 31 * 60_000);
    await expect(confirmCheckout(ownerA, shopA(), r, deps)).rejects.toMatchObject({ status: 400 });
    expect(toss.issueCalls).toHaveLength(0);
  });

  it("카드 거절이면 구독을 만들지 않고, 다시 불러도 결제하지 않는다", async () => {
    toss.onCharge(() => ({ ok: false, kind: "declined", code: "REJECT_CARD_PAYMENT", message: "", httpStatus: 403 }));
    const r = await startAndReturn();
    const err = await confirmCheckout(ownerA, shopA(), r, deps).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err).toMatchObject({ status: 402, message: "한도 초과나 잔액 부족으로 결제되지 않았어요." });
    expect(memory.subscriptions.has("modf-shop-a")).toBe(false);
    expect(shopA().plan).toBe("lite");
    await expect(confirmCheckout(ownerA, shopA(), r, deps)).rejects.toMatchObject({ status: 400 });
    expect(toss.chargeCalls).toHaveLength(1);
    expect([...memory.payments.values()][0]).toMatchObject({ status: "failed", failureCode: "REJECT_CARD_PAYMENT" });
  });

  it("카드 등록(빌링키 발급) 거절이면 결제하지 않는다", async () => {
    toss.onIssue(() => ({ ok: false, kind: "declined", code: "INVALID_CARD_EXPIRATION", message: "", httpStatus: 400 }));
    const r = await startAndReturn();
    await expect(confirmCheckout(ownerA, shopA(), r, deps)).rejects.toMatchObject({ status: 402 });
    expect(toss.chargeCalls).toHaveLength(0);
    expect(memory.accounts.get("modf-shop-a")!.billingKeyCipher).toBeNull();
  });

  it("결과를 모르면 pending → 다시 확인하면 같은 주문번호로 확인해서 결제 완료 (두 번 결제 안 됨)", async () => {
    toss.chargeButLoseResponse();
    const r = await startAndReturn();
    expect((await confirmCheckout(ownerA, shopA(), r, deps)).status).toBe("pending");
    expect(memory.subscriptions.has("modf-shop-a")).toBe(false);

    // 결과 확인 전에는 새 카드 등록(새 결제)을 시작할 수 없다
    await expect(startCheckout(ownerA, shopA(), { purpose: "subscribe", plan: "lite" }, deps)).rejects.toMatchObject({ status: 409 });
    const page = await loadBillingPageData(shopA(), "owner", deps);
    expect(page.openCheckoutId).toBe(r.checkoutId);

    const second = await confirmCheckout(ownerA, shopA(), { checkoutId: r.checkoutId }, deps);
    expect(second.status).toBe("paid");
    expect(new Set(toss.chargeCalls.map((c) => c.orderId)).size).toBe(1);
    expect(toss.approved.size).toBe(1);
    expect(memory.subscriptions.get("modf-shop-a")!.status).toBe("active");
  });

  it("그 사이 매니저가 수동으로 켰으면 첫 결제를 하지 않는다", async () => {
    const r = await startAndReturn();
    seedSubscription("modf-shop-a", { status: "manual", provider: "manual" });
    await expect(confirmCheckout(ownerA, shopA(), r, deps)).rejects.toMatchObject({ status: 400 });
    expect(toss.chargeCalls).toHaveLength(0);
  });
});

describe("카드 바꾸기·해지 취소", () => {
  it("연체 중에 카드를 바꾸면 바로 다시 결제해서 이용 중으로 돌아간다", async () => {
    seedSubscription("modf-shop-a", {
      status: "past_due",
      provider: "toss",
      currentPeriodEnd: "2026-10-14T06:00:00.000Z",
      nextBillingAt: "2026-10-17T06:00:00.000Z",
      pastDueSince: "2026-10-14T01:00:00.000Z",
    });
    seedCardAccount("modf-shop-a", deps);
    const start = await startCheckout(ownerA, shopA(), { purpose: "card" }, deps);
    const checkoutId = new URL(start.successUrl).searchParams.get("checkout")!;
    const result = await confirmCheckout(ownerA, shopA(), { checkoutId, customerKey: start.customerKey, authKey: "auth2" }, deps);
    expect(result).toEqual({ status: "card_updated", message: "카드를 바꾸고 밀린 요금을 결제했어요." });
    const sub = memory.subscriptions.get("modf-shop-a")!;
    expect(sub).toMatchObject({ status: "active", pastDueSince: null, currentPeriodEnd: "2026-11-14T06:00:00.000Z" });
    expect(toss.chargeCalls[0].billingKey).toBe(`bk_secret_${start.customerKey}`); // 새 카드
    expect(sub.billingKeyRef).toBe("billingAccounts/modf-shop-a#2");
  });

  it("해지 → 해지 취소하면 다음 결제일이 돌아온다", async () => {
    seedSubscription("modf-shop-a", {
      status: "active",
      provider: "toss",
      currentPeriodEnd: "2026-11-16T06:00:00.000Z",
      nextBillingAt: "2026-11-16T06:00:00.000Z",
    });
    seedCardAccount("modf-shop-a", deps);
    await cancelSubscription(ownerA, shopA(), deps);
    expect(memory.subscriptions.get("modf-shop-a")!.nextBillingAt).toBeNull();
    const page = await loadBillingPageData(shopA(), "owner", deps);
    expect(page.actions.canResume).toBe(true);
    expect(page.current?.cancelScheduled).toBe(true);

    await resumeSubscription(ownerA, shopA(), deps);
    expect(memory.subscriptions.get("modf-shop-a")!).toMatchObject({
      status: "active",
      cancelAtPeriodEnd: false,
      nextBillingAt: "2026-11-16T06:00:00.000Z",
    });
  });
});

describe("화면 값 (loadBillingPageData)", () => {
  it("결제 키·주문번호·매니저 메모·customerKey 를 화면에 보내지 않는다", async () => {
    const r = await startAndReturn();
    await confirmCheckout(ownerA, shopA(), r, deps);
    memory.subscriptions.set("modf-shop-a", { ...memory.subscriptions.get("modf-shop-a")!, note: "매니저 메모: 입금자명 다름" });
    const page = await loadBillingPageData(shopA(), "owner", deps);
    const json = JSON.stringify(page);
    const account = memory.accounts.get("modf-shop-a")!;
    expect(json).not.toContain(account.customerKey);
    expect(json).not.toContain(account.billingKeyCipher!);
    expect(json).not.toContain("billingAccounts/");
    expect(json).not.toContain(r.checkoutId);
    expect(json).not.toContain("pk_");
    expect(json).not.toContain("매니저 메모");
    expect(page.current).toMatchObject({ planName: "스탠다드", statusLabel: "이용 중", card: { company: "현대", numberTail: "123*" } });
    expect(page.payments[0]).toMatchObject({ amountLabel: "2,200원", statusLabel: "결제 완료" });
  });

  it("가격이 없으면 '가격 준비 중', 결제 준비 전 표시", async () => {
    const page = await loadBillingPageData(shopA(), "owner", createTestDeps(toss.api, clock, { priceOf: () => null }));
    expect(page.cardBilling).toBe(false);
    expect(page.plans.map((p) => p.priceLabel)).toEqual(["가격 준비 중", "가격 준비 중", "가격 준비 중"]);
    expect(page.actions.canSubscribe).toBe(false);
  });
});
