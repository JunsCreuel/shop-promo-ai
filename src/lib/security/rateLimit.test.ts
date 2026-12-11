import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * rateLimit: Firestore 트랜잭션을 가짜(메모리)로 바꿔 규칙만 확인한다.
 */
const store = new Map<string, Record<string, unknown>>();

vi.mock("@/lib/firebase/admin", () => {
  const doc = (id: string) => ({ id });
  return {
    db: {
      collection: () => ({ doc }),
      runTransaction: async (fn: (tx: unknown) => unknown) =>
        fn({
          get: async (ref: { id: string }) => ({
            exists: store.has(ref.id),
            data: () => store.get(ref.id),
          }),
          set: (ref: { id: string }, value: Record<string, unknown>) => store.set(ref.id, value),
          update: (ref: { id: string }, value: Record<string, unknown>) =>
            store.set(ref.id, { ...store.get(ref.id), ...value }),
        }),
    },
  };
});
vi.mock("@/lib/env", () => ({ isUsingEmulators: () => false }));

const { rateLimit, assertRateLimit, RateLimitError } = await import("./rateLimit");

beforeEach(() => {
  store.clear();
  vi.useRealTimers();
});

describe("rateLimit", () => {
  it("창 안에서 limit 번까지만 통과", async () => {
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit("k", 3, 60));
    expect(results.map((r) => r.ok)).toEqual([true, true, true, false]);
    expect(results[3].retryAfterSec).toBeGreaterThan(0);
  });
  it("창이 지나면 다시 센다", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-16T00:00:00Z"));
    await rateLimit("k2", 1, 60);
    expect((await rateLimit("k2", 1, 60)).ok).toBe(false);
    vi.setSystemTime(new Date("2026-10-16T00:01:01Z"));
    expect((await rateLimit("k2", 1, 60)).ok).toBe(true);
  });
  it("열쇠는 해시로 저장한다 (이메일이 그대로 남지 않음)", async () => {
    await rateLimit("session:owner@example.com", 3, 60);
    const keys = [...store.keys()];
    expect(keys[0]).toMatch(/^[0-9a-f]{64}$/);
  });
  it("assertRateLimit 은 넘치면 429", async () => {
    for (let i = 0; i < 10; i++) await assertRateLimit("exportPerUser", "u1");
    await expect(assertRateLimit("exportPerUser", "u1")).rejects.toBeInstanceOf(RateLimitError);
    await expect(assertRateLimit("exportPerUser", "u1")).rejects.toMatchObject({ status: 429 });
  });
});
