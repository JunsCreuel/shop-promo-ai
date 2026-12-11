import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPendingOrder, readPendingOrder, savePendingOrder } from "./pendingOrder";
import type { FullJob } from "./FullResults";

/**
 * P-008 R2 (2026-11-25 팀장 결정: 차감은 2단계 "만들기"에서 그대로, 대신 이어서 하기): 사진 고르기·"이 글로 만들까요?"에서
 * 새로고침하거나 나갔다 오면 쓴 횟수를 잃었다 → 3단계에 들어온 주문(쿠폰 포함)을 이 기기에 계정별로 두고, 쿠폰 기한 안에 /create 로 오면 3단계부터.
 */
const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

const job = (over: Partial<FullJob> = {}): FullJob =>
  ({
    id: 3,
    ticket: "abcdefghijklmnop",
    ticketUntil: 10_000,
    sizeId: "poster",
    draft: { label: "", shop: "온기 국밥집", headline: "국밥", points: "", price: "", was: "" },
    aspect: "3:4",
    looks: ["bleed"],
    industry: "food",
    industryEn: "",
    subject: "",
    bigWord: "",
    watermark: false,
    shopName: "온기 국밥집",
    ...over,
  }) as FullJob;

describe("3단계 주문 이어서 하기", () => {
  it("저장한 계정 · 쿠폰 기한 안이면 돌려준다", () => {
    savePendingOrder("u1", job(), true);
    expect(readPendingOrder("u1", 5_000)).toMatchObject({
      photos: true,
      job: { ticket: "abcdefghijklmnop", shopName: "온기 국밥집" },
    });
  });
  it("다른 계정이면 주지 않는다 (같은 기기를 같이 쓸 때)", () => {
    savePendingOrder("u1", job(), true);
    expect(readPendingOrder("u2", 5_000)).toBeNull();
  });
  it("쿠폰 기한이 지났으면 지우고 null", () => {
    savePendingOrder("u1", job(), false);
    expect(readPendingOrder("u1", 20_000)).toBeNull();
    expect(mem.size).toBe(0);
  });
  it("쿠폰이 없는 주문(관리자 등)은 두지 않는다", () => {
    savePendingOrder("u1", job({ ticket: null }), true);
    expect(mem.size).toBe(0);
  });
  it("그리기를 시작하면 지운다", () => {
    savePendingOrder("u1", job(), true);
    clearPendingOrder();
    expect(readPendingOrder("u1", 5_000)).toBeNull();
  });
  it("사장님 사진이 너무 크면(보관함 한도) 두지 않는다", () => {
    savePendingOrder(
      "u1",
      job({ photo: `data:image/jpeg;base64,${"A".repeat(2_100_000)}` }),
      false,
    );
    expect(mem.size).toBe(0);
  });
  it("보관함을 못 쓰는 브라우저면 조용히 넘어간다", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => savePendingOrder("u1", job(), true)).not.toThrow();
    expect(readPendingOrder("u1", 5_000)).toBeNull();
  });
});
