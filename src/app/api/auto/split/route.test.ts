import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * P-018 A2 (2026-11-28 팀장 점검): 시안을 다시 그린 뒤 그 시안의 수정 화면을 다시 열면 "수정 1번"이 또 들었다.
 * → 내 디자인의 시안 칸으로 나누면 서버가 칸마다 한 번만 받고, 나눌 그림도 서버가 저장된 시안에서 읽는다.
 */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/credits/credits", () => ({ chargeCredits: vi.fn(), refundCredits: vi.fn(), creditsForResponse: vi.fn(() => ({ credits: 100 })), getCreditStatus: vi.fn(async () => ({ plan: "starter", balance: 200, unlimited: false })) }));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/auto/imageGen", () => ({ isImageConfigured: () => true }));
vi.mock("@/lib/auto/fullResSplit", () => ({ splitFullRes: vi.fn() }));
vi.mock("@/lib/designs/designs", () => ({ claimSplitSlot: vi.fn(), releaseSplitSlot: vi.fn(), slotImage: vi.fn() }));

const guards = await import("@/lib/auth/guards");
const credits = await import("@/lib/credits/credits");
const split = await import("@/lib/auto/fullResSplit");
const designs = await import("@/lib/designs/designs");
const { POST } = await import("./route");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const request = (body: Record<string, unknown>) =>
  new Request("http://localhost:3000/api/auto/split", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" }, body: JSON.stringify(body) });
const charge = { action: "split", credits: 100, status: { plan: "starter", balance: 100, unlimited: false } } as never;

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(credits.chargeCredits).mockReset().mockResolvedValue(charge);
  vi.mocked(credits.refundCredits).mockReset();
  vi.mocked(designs.releaseSplitSlot).mockReset().mockResolvedValue(undefined);
  vi.mocked(designs.slotImage).mockReset().mockResolvedValue({ buf: Buffer.from("x"), type: "image/jpeg" });
  vi.mocked(split.splitFullRes).mockReset().mockResolvedValue({ w: 1080, h: 1440, plate: "p", layers: [], cleaned: 0 } as never);
});

describe("POST /api/auto/split — 시안 칸마다 한 번 (A2)", () => {
  it("처음 나누는 칸은 1번 사용, 서버가 저장된 시안을 읽는다", async () => {
    vi.mocked(designs.claimSplitSlot).mockResolvedValue(true);
    const res = await POST(request({ designId: "design123", slot: 1 }));
    expect(res.status).toBe(200);
    expect(designs.slotImage).toHaveBeenCalledWith(owner, "design123", 1);
    expect(credits.chargeCredits).toHaveBeenCalledWith(owner, "split");
    expect(vi.mocked(split.splitFullRes).mock.calls[0][0].image).toBe(`data:image/jpeg;base64,${Buffer.from("x").toString("base64")}`);
  });

  it("이미 받은 칸(다시 그린 뒤 다시 열기)은 빼지 않는다", async () => {
    vi.mocked(designs.claimSplitSlot).mockResolvedValue(false);
    const res = await POST(request({ designId: "design123", slot: 1 }));
    expect(res.status).toBe(200);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
  });

  it("나누기가 실패하면 돌려주고 장부에서도 뺀다", async () => {
    vi.mocked(designs.claimSplitSlot).mockResolvedValue(true);
    vi.mocked(split.splitFullRes).mockRejectedValue(new Error("boom"));
    const res = await POST(request({ designId: "design123", slot: 1 }));
    expect(res.status).toBe(502);
    expect(credits.refundCredits).toHaveBeenCalled();
    expect(designs.releaseSplitSlot).toHaveBeenCalledWith(owner, "design123", 1);
  });

  it("저장 전 그림(image)은 예전처럼 매번 1번", async () => {
    const res = await POST(request({ image: "data:image/png;base64,AAAA" }));
    expect(res.status).toBe(200);
    expect(designs.claimSplitSlot).not.toHaveBeenCalled();
    expect(credits.chargeCredits).toHaveBeenCalledTimes(1);
  });
});
