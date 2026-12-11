import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
vi.mock("@/lib/clients/store", () => ({ addMessage: vi.fn(async (id: string, who: string, text: string) => { calls.push(`msg:${id}:${who}:${text}`); }) }));
vi.mock("@/lib/app/push", () => ({ notifyShop: vi.fn(async (id: string, text: string) => { calls.push(`push:${id}:${text}`); }) }));

const { deliverProactive, pushHour } = await import("./deliver");

describe("deliverProactive", () => {
  beforeEach(() => { calls.length = 0; });

  it("낮에는 앱 대화에 남기고 알림도 보낸다", async () => {
    expect(await deliverProactive("c1", "연말 홍보 준비할까요?", new Date("2026-12-11T01:00:00Z"))).toEqual({ pushed: true });
    expect(calls).toEqual(["msg:c1:promo:연말 홍보 준비할까요?", "push:c1:연말 홍보 준비할까요?"]);
  });

  it("밤에는 앱 대화에만 남긴다", async () => {
    expect(await deliverProactive("c1", "안녕", new Date("2026-12-11T13:00:00Z"))).toEqual({ pushed: false });
    expect(calls).toEqual(["msg:c1:promo:안녕"]);
  });
});

describe("pushHour", () => {
  it("한국 시각 9시부터 21시 전까지", () => {
    expect(pushHour(new Date("2026-12-11T00:00:00Z"))).toBe(true); // 9시
    expect(pushHour(new Date("2026-12-10T23:59:00Z"))).toBe(false); // 8시 59분
    expect(pushHour(new Date("2026-12-11T12:00:00Z"))).toBe(false); // 21시
  });
});
