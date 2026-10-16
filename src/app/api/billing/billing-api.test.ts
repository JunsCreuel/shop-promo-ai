import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * /api/billing/* · /api/cron/billing 라우트 테스트.
 * 로그인(세션)과 Firestore 는 가짜, 권한 확인(guards.ts)은 진짜 코드를 그대로 쓴다.
 *  - 원장님은 다른 가게의 구독을 바꿀 수 없다
 *  - 수동 활성화는 매니저만
 *  - 화면이 보낸 금액·요금제·상태는 무시하고 서버 설정으로만 결제
 */
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/db/shops", async () => {
  const { memory } = await import("@/lib/billing/testing/memoryStore");
  return {
    getShop: memory.db.getShop,
    getShopByOwnerUid: async (uid: string) => [...memory.shops.values()].find((s) => s.ownerUid === uid) ?? null,
  };
});
vi.mock("@/lib/db", async () => (await import("@/lib/billing/testing/memoryStore")).memory.db);
vi.mock("@/lib/billing/accountStore", async () => (await import("@/lib/billing/testing/memoryStore")).memory.accountStore);
vi.mock("@/lib/revalidate", () => ({ revalidateShopPages: vi.fn() }));
vi.mock("@/lib/billing/deps", () => ({ defaultBillingDeps: vi.fn(), configuredPrice: vi.fn() }));

const session = await import("@/lib/auth/session");
const depsModule = await import("@/lib/billing/deps");
const { memory, createFakeToss, createTestDeps, TEST_PRICES } = await import("@/lib/billing/testing/memoryStore");
const { manager, owner, seedCardAccount, seedShop, seedSubscription } = await import("@/lib/billing/testing/fixtures");
const checkoutRoute = await import("./checkout/route");
const confirmRoute = await import("./confirm/route");
const planRoute = await import("./plan/route");
const cancelRoute = await import("./cancel/route");
const resumeRoute = await import("./resume/route");
const manualRoute = await import("./manual-activate/route");
const cronRoute = await import("../cron/billing/route");

const NOW = new Date("2026-10-16T06:00:00.000Z");
const ownerA = owner("modf-owner-a");
const ownerB = owner("modf-owner-b");
const mgr = manager();
let toss: ReturnType<typeof createFakeToss>;
let deps: ReturnType<typeof createTestDeps>;

function loginAs(user: SessionUser | null) {
  vi.mocked(session.getSessionUser).mockResolvedValue(user);
}

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000", ...headers },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  memory.reset();
  toss = createFakeToss();
  const clock = { now: NOW };
  memory.setClock(() => clock.now);
  deps = createTestDeps(toss.api, clock);
  vi.mocked(depsModule.defaultBillingDeps).mockReturnValue(deps);
  seedShop("modf-shop-a", ownerA, "lite");
  seedShop("modf-shop-b", ownerB, "lite");
  seedShop("modf-shop-p", owner("modf-owner-p"), "premium");
  loginAs(ownerA);
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("다른 가게의 구독은 바꿀 수 없다", () => {
  beforeEach(() => {
    seedSubscription("modf-shop-a", {
      status: "active",
      provider: "toss",
      currentPeriodEnd: "2026-11-16T06:00:00.000Z",
      nextBillingAt: "2026-11-16T06:00:00.000Z",
    });
    seedCardAccount("modf-shop-a", deps);
  });

  it.each([
    ["/api/billing/cancel", cancelRoute.POST, { shopId: "modf-shop-a" }],
    ["/api/billing/resume", resumeRoute.POST, { shopId: "modf-shop-a" }],
    ["/api/billing/plan", planRoute.POST, { shopId: "modf-shop-a", plan: "premium" }],
    ["/api/billing/checkout", checkoutRoute.POST, { shopId: "modf-shop-a", purpose: "card" }],
    ["/api/billing/confirm", confirmRoute.POST, { shopId: "modf-shop-a", checkoutId: "a".repeat(24) }],
  ])("%s: 다른 원장님이면 403, 아무것도 바뀌지 않음", async (path, handler, body) => {
    const before = JSON.stringify([memory.subscriptions.get("modf-shop-a"), memory.accounts.get("modf-shop-a")]);
    loginAs(ownerB);
    const res = await handler(post(path, body));
    expect(res.status).toBe(403);
    expect(JSON.stringify([memory.subscriptions.get("modf-shop-a"), memory.accounts.get("modf-shop-a")])).toBe(before);
    expect(toss.chargeCalls).toHaveLength(0);
  });

  it("매니저도 원장님 대신 결제·해지할 수 없다 (프리미엄 가게 포함)", async () => {
    loginAs(mgr);
    expect((await cancelRoute.POST(post("/api/billing/cancel", { shopId: "modf-shop-a" }))).status).toBe(403);
    expect(
      (await checkoutRoute.POST(post("/api/billing/checkout", { shopId: "modf-shop-p", purpose: "subscribe", plan: "premium" }))).status,
    ).toBe(403);
    expect(memory.subscriptions.get("modf-shop-a")!.status).toBe("active");
  });

  it("로그인하지 않았으면 401", async () => {
    loginAs(null);
    expect((await cancelRoute.POST(post("/api/billing/cancel", { shopId: "modf-shop-a" }))).status).toBe(401);
  });

  it("다른 사이트에서 보낸 요청은 403, JSON 이 아니면 415", async () => {
    const crossSite = await cancelRoute.POST(post("/api/billing/cancel", { shopId: "modf-shop-a" }, { origin: "https://evil.example" }));
    expect(crossSite.status).toBe(403);
    const notJson = await cancelRoute.POST(post("/api/billing/cancel", { shopId: "modf-shop-a" }, { "content-type": "text/plain" }));
    expect(notJson.status).toBe(415);
    expect(memory.subscriptions.get("modf-shop-a")!.status).toBe("active");
  });

  it("본인 가게는 해지할 수 있다", async () => {
    const res = await cancelRoute.POST(post("/api/billing/cancel", { shopId: "modf-shop-a" }));
    expect(res.status).toBe(200);
    expect((await res.json()).message).toContain("해지했어요");
    expect(memory.subscriptions.get("modf-shop-a")!.status).toBe("canceled");
  });
});

describe("화면이 보낸 금액·요금제는 무시한다", () => {
  it("checkout·confirm 에 amount·plan·status 를 넣어도 서버에 저장된 checkout 과 설정 가격으로만 결제", async () => {
    const startRes = await checkoutRoute.POST(
      post("/api/billing/checkout", { shopId: "modf-shop-a", purpose: "subscribe", plan: "standard", amount: 1, price: 1 }),
    );
    expect(startRes.status).toBe(200);
    const { checkout } = await startRes.json();
    expect(checkout).not.toHaveProperty("amount");
    const checkoutId = new URL(checkout.successUrl).searchParams.get("checkout");

    const confirmRes = await confirmRoute.POST(
      post("/api/billing/confirm", {
        shopId: "modf-shop-a",
        checkoutId,
        customerKey: checkout.customerKey,
        authKey: "auth_from_toss",
        amount: 1,
        plan: "premium",
        status: "active",
      }),
    );
    expect(confirmRes.status).toBe(200);
    expect(await confirmRes.json()).toMatchObject({ ok: true, status: "paid" });
    expect(toss.chargeCalls).toHaveLength(1);
    expect(toss.chargeCalls[0].amount).toBe(TEST_PRICES.standard);
    expect(memory.subscriptions.get("modf-shop-a")!.plan).toBe("standard");
    expect([...memory.payments.values()][0].amount).toBe(TEST_PRICES.standard);
  });

  it("응답에 빌링키·시크릿이 들어가지 않는다", async () => {
    const startRes = await checkoutRoute.POST(post("/api/billing/checkout", { shopId: "modf-shop-a", purpose: "subscribe", plan: "lite" }));
    const { checkout } = await startRes.json();
    const checkoutId = new URL(checkout.successUrl).searchParams.get("checkout");
    const res = await confirmRoute.POST(
      post("/api/billing/confirm", { shopId: "modf-shop-a", checkoutId, customerKey: checkout.customerKey, authKey: "auth_x" }),
    );
    const text = await res.text();
    expect(text).not.toContain("bk_secret");
    expect(text).not.toContain(memory.accounts.get("modf-shop-a")!.billingKeyCipher!);
  });

  it("잘못된 값(모르는 요금제·이상한 authKey)은 400", async () => {
    expect((await checkoutRoute.POST(post("/api/billing/checkout", { shopId: "modf-shop-a", purpose: "subscribe", plan: "gold" }))).status).toBe(400);
    expect((await checkoutRoute.POST(post("/api/billing/checkout", { shopId: "modf-shop-a", purpose: "subscribe" }))).status).toBe(400);
    expect(
      (await confirmRoute.POST(post("/api/billing/confirm", { shopId: "modf-shop-a", checkoutId: "a".repeat(24), authKey: "has space" })))
        .status,
    ).toBe(400);
    expect((await cancelRoute.POST(post("/api/billing/cancel", { shopId: "../shops/x" }))).status).toBe(400);
  });
});

describe("POST /api/billing/manual-activate", () => {
  const body = { shopId: "modf-shop-a", plan: "standard", periodEnd: "2026-11-30", note: "10월분 계좌이체 확인\u0000" };

  it("원장님은 403 (자기 가게라도), 구독은 그대로", async () => {
    loginAs(ownerA);
    const res = await manualRoute.POST(post("/api/billing/manual-activate", body));
    expect(res.status).toBe(403);
    expect(memory.subscriptions.has("modf-shop-a")).toBe(false);
    expect(memory.shops.get("modf-shop-a")!.plan).toBe("lite");
  });

  it("로그인하지 않았으면 401", async () => {
    loginAs(null);
    expect((await manualRoute.POST(post("/api/billing/manual-activate", body))).status).toBe(401);
  });

  it("매니저는 켤 수 있다: status manual, 기간 끝 = 그날 자정(한국 시간), 가게 요금제도 바뀜", async () => {
    loginAs(mgr);
    const res = await manualRoute.POST(post("/api/billing/manual-activate", body));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.subscription).toEqual({ plan: "standard", status: "manual", provider: "manual", currentPeriodEnd: "2026-11-30T15:00:00.000Z" });
    expect(json.subscription).not.toHaveProperty("note");
    const sub = memory.subscriptions.get("modf-shop-a")!;
    expect(sub).toMatchObject({ status: "manual", provider: "manual", nextBillingAt: null, note: "10월분 계좌이체 확인" });
    expect(memory.shops.get("modf-shop-a")!.plan).toBe("standard");
  });

  it("카드 구독 중인 가게를 수동으로 바꾸면 자동결제가 멈춘다", async () => {
    seedSubscription("modf-shop-a", { status: "active", provider: "toss", nextBillingAt: "2026-10-20T00:00:00.000Z" });
    loginAs(mgr);
    await manualRoute.POST(post("/api/billing/manual-activate", body));
    expect(memory.subscriptions.get("modf-shop-a")!.nextBillingAt).toBeNull();
  });

  it("지난 날짜·너무 먼 날짜·없는 가게·이상한 날짜는 거절", async () => {
    loginAs(mgr);
    expect((await manualRoute.POST(post("/api/billing/manual-activate", { ...body, periodEnd: "2026-10-01" }))).status).toBe(400);
    expect((await manualRoute.POST(post("/api/billing/manual-activate", { ...body, periodEnd: "2030-01-01" }))).status).toBe(400);
    expect((await manualRoute.POST(post("/api/billing/manual-activate", { ...body, periodEnd: "11/30" }))).status).toBe(400);
    expect((await manualRoute.POST(post("/api/billing/manual-activate", { ...body, shopId: "modf-nope" }))).status).toBe(404);
    expect(memory.subscriptions.has("modf-shop-a")).toBe(false);
  });
});

describe("GET·POST /api/cron/billing", () => {
  function cronRequest(auth?: string, method = "GET") {
    return new Request("http://localhost:3000/api/cron/billing", { method, headers: auth ? { authorization: auth } : {} });
  }

  it("CRON_SECRET 이 맞아야 실행 (아니면 401, 설정이 없으면 503)", async () => {
    const before = process.env.CRON_SECRET;
    try {
      process.env.CRON_SECRET = "modf-test-cron-secret";
      expect((await cronRoute.GET(cronRequest())).status).toBe(401);
      expect((await cronRoute.GET(cronRequest("Bearer wrong"))).status).toBe(401);
      expect((await cronRoute.POST(cronRequest("modf-test-cron-secret", "POST"))).status).toBe(401);
      const ok = await cronRoute.GET(cronRequest("Bearer modf-test-cron-secret"));
      expect(ok.status).toBe(200);
      const json = await ok.json();
      expect(json.ok).toBe(true);
      expect(json.summary).toMatchObject({ charged: 0, errors: 0 });
      expect((await cronRoute.POST(cronRequest("Bearer modf-test-cron-secret", "POST"))).status).toBe(200);

      delete process.env.CRON_SECRET;
      expect((await cronRoute.GET(cronRequest("Bearer "))).status).toBe(503);
    } finally {
      if (before === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = before;
    }
  });
});
