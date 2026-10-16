import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser, Shop } from "@/lib/types";

/** 문지기(enterAiGate) 순서와 실패 응답. Firestore 는 가짜로 바꾼다. */

vi.mock("@/lib/db", () => ({ getSubscription: vi.fn(), listAiUsage: vi.fn() }));
vi.mock("./store", () => ({ hitRateLimit: vi.fn(), acquireLock: vi.fn(), releaseLock: vi.fn() }));

const db = await import("@/lib/db");
const store = await import("./store");
const { enterAiGate, AiGateError } = await import("./gate");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const manager: SessionUser = { ...owner, uid: "m1", role: "manager" };
const shop = (plan: Shop["plan"]) => ({ id: "s1", ownerUid: "u1", plan }) as Shop;
const active = { status: "manual", currentPeriodEnd: null } as never;

beforeEach(() => {
  vi.mocked(db.getSubscription).mockResolvedValue(active);
  vi.mocked(db.listAiUsage).mockResolvedValue([]);
  vi.mocked(store.hitRateLimit).mockResolvedValue({ allowed: true, retryAfterSec: 0 });
  vi.mocked(store.acquireLock).mockResolvedValue("token");
  vi.mocked(store.releaseLock).mockReset();
});

async function gateError(p: Promise<unknown>) {
  const err = await p.catch((e) => e);
  expect(err).toBeInstanceOf(AiGateError);
  return err as InstanceType<typeof AiGateError>;
}

describe("enterAiGate", () => {
  it("통과하면 남은 횟수와 잠금 풀기를 돌려준다", async () => {
    const pass = await enterAiGate({ user: owner, shop: shop("lite"), feature: "P1" });
    expect(pass).toMatchObject({ actor: "owner", counted: true, dailyUsed: 0, remaining: { remaining: 3, used: 0 } });
    await pass.release();
    expect(store.releaseLock).toHaveBeenCalledWith("s1_P1_owner", "token");
  });

  it("요금제에서 쓸 수 없으면 403 plan_not_allowed (잠금·구독 확인 전에)", async () => {
    const err = await gateError(enterAiGate({ user: owner, shop: shop("lite"), feature: "P4" }));
    expect(err).toMatchObject({ status: 403, reason: "plan_not_allowed" });
    expect(store.acquireLock).not.toHaveBeenCalled();
  });

  it("매니저는 프리미엄 가게만", async () => {
    expect(await gateError(enterAiGate({ user: manager, shop: shop("standard"), feature: "P1" }))).toMatchObject({ status: 403 });
    await expect(enterAiGate({ user: manager, shop: shop("premium"), feature: "P1" })).resolves.toMatchObject({ actor: "manager" });
  });

  it("P7 방식: 스탠다드는 suggest 만", async () => {
    expect(await gateError(enterAiGate({ user: owner, shop: shop("standard"), feature: "P7", mode: "plan" }))).toMatchObject({ reason: "plan_not_allowed" });
    await expect(enterAiGate({ user: owner, shop: shop("standard"), feature: "P7", mode: "suggest" })).resolves.toBeTruthy();
  });

  it("구독이 없으면 403 subscription_inactive", async () => {
    vi.mocked(db.getSubscription).mockResolvedValue(null);
    expect(await gateError(enterAiGate({ user: owner, shop: shop("lite"), feature: "P1" }))).toMatchObject({ status: 403, reason: "subscription_inactive" });
  });

  it("속도 제한에 걸리면 429 rate_limited", async () => {
    vi.mocked(store.hitRateLimit).mockResolvedValue({ allowed: false, retryAfterSec: 30 });
    expect(await gateError(enterAiGate({ user: owner, shop: shop("lite"), feature: "P1" }))).toMatchObject({ status: 429, reason: "rate_limited", retryAfterSec: 30 });
  });

  it("같은 기능을 이미 만드는 중이면 429 busy", async () => {
    vi.mocked(store.acquireLock).mockResolvedValue(null);
    expect(await gateError(enterAiGate({ user: owner, shop: shop("lite"), feature: "P1" }))).toMatchObject({ status: 429, reason: "busy" });
  });

  it("이번 달 횟수를 다 썼으면 429 quota_exceeded (remaining 0) 그리고 잠금을 푼다", async () => {
    vi.mocked(db.listAiUsage).mockImplementation(async (q) =>
      q.countedToQuota ? ([1, 2, 3].map(() => ({ promptId: "P1", triggeredBy: "owner", countedToQuota: true })) as never) : [],
    );
    const err = await gateError(enterAiGate({ user: owner, shop: shop("lite"), feature: "P1" }));
    expect(err).toMatchObject({ status: 429, reason: "quota_exceeded", remaining: { remaining: 0, used: 3 } });
    expect(store.releaseLock).toHaveBeenCalled();
  });

  it("하루 한도(실패·자동 재생성 20회)를 넘으면 429 daily_retry_cap", async () => {
    vi.mocked(db.listAiUsage).mockImplementation(async (q) =>
      q.countedToQuota === false ? (Array.from({ length: 20 }, () => ({ promptId: "P2", triggeredBy: "system", countedToQuota: false })) as never) : [],
    );
    expect(await gateError(enterAiGate({ user: owner, shop: shop("lite"), feature: "P2" }))).toMatchObject({ reason: "daily_retry_cap" });
  });

  it("P9·P3-1 은 횟수·잠금·하루 한도 없이 (속도 제한만)", async () => {
    vi.mocked(db.listAiUsage).mockImplementation(async () => Array.from({ length: 50 }, () => ({ promptId: "P2", triggeredBy: "system", countedToQuota: false })) as never);
    const pass = await enterAiGate({ user: owner, shop: shop("lite"), feature: "P9" });
    expect(pass).toMatchObject({ counted: false, remaining: null });
    await expect(enterAiGate({ user: owner, shop: shop("lite"), feature: "P3-1" })).resolves.toBeTruthy();
    expect(store.acquireLock).not.toHaveBeenCalled();
  });
});
