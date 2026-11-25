import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * P-008 인쇄용 고화질 (2026-11-25 팀장 결정, 요금제팀 P-003 11장 M12): 나누기 디자인은 층(7개 안팎)마다 키워 처음에 700이 빠졌는데 버튼엔 "처음 100".
 * → 편집기가 지금 모습을 한 장으로 합쳐 보내고({ image }), 서버는 그 한 장만 키운다. 차감은 디자인 하나에 한 번. 실제 원가를 기록한다.
 */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/credits/credits", () => ({ chargeCredits: vi.fn(), refundCredits: vi.fn(), creditsForResponse: vi.fn(() => ({ credits: 900 })), getCreditStatus: vi.fn() }));
vi.mock("@/lib/auto/imageGen", () => ({
  ImageGenError: class extends Error {},
  isImageConfigured: () => true,
  hasAlpha: vi.fn(async () => false),
  upscaleImage: vi.fn(async () => ({ buf: Buffer.from([1, 2, 3]), type: "image/jpeg" })),
}));
vi.mock("@/lib/admin/usage", () => ({ recordCost: vi.fn() }));
vi.mock("@/lib/designs/designs", () => ({
  getDesign: vi.fn(),
  hqExists: vi.fn(),
  hqName: vi.fn(),
  readAsset: vi.fn(),
  saveHq: vi.fn(),
  mergedHqName: vi.fn(() => "0123456789abcdef.hq.jpg"),
  assetExists: vi.fn(),
  saveMergedHq: vi.fn(async () => "/api/designs/d1/asset/0123456789abcdef.hq.jpg"),
  markHqPaid: vi.fn(),
}));

const guards = await import("@/lib/auth/guards");
const credits = await import("@/lib/credits/credits");
const designs = await import("@/lib/designs/designs");
const gen = await import("@/lib/auto/imageGen");
const usage = await import("@/lib/admin/usage");
const { POST } = await import("./route");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const IMAGE = "data:image/jpeg;base64,/9j/AAAA";
const call = () =>
  POST(
    new Request("http://localhost:3000/api/designs/d1/upscale", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" },
      body: JSON.stringify({ image: IMAGE }),
    }),
    { params: Promise.resolve({ id: "d1" }) },
  );

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(credits.getCreditStatus).mockReset().mockResolvedValue({ plan: "starter", balance: 1000, unlimited: false });
  vi.mocked(credits.chargeCredits).mockReset().mockResolvedValue({ action: "upscale", credits: 100, status: { plan: "starter", balance: 900, unlimited: false } });
  vi.mocked(designs.getDesign).mockReset().mockResolvedValue({ id: "d1" } as never);
  vi.mocked(designs.assetExists).mockReset().mockResolvedValue(false);
  vi.mocked(designs.markHqPaid).mockReset();
  vi.mocked(gen.upscaleImage).mockClear();
  vi.mocked(usage.recordCost).mockReset();
});

describe("POST /api/designs/{id}/upscale — 합친 한 장", () => {
  it("처음: 한 번 빼고 한 장만 키워 저장, 디자인에 '고화질 씀' 표시, 원가 기록", async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, url: "/api/designs/d1/asset/0123456789abcdef.hq.jpg" });
    expect(credits.chargeCredits).toHaveBeenCalledTimes(1);
    expect(vi.mocked(credits.chargeCredits).mock.calls[0][1]).toBe("upscale");
    expect(gen.upscaleImage).toHaveBeenCalledTimes(1);
    expect(designs.markHqPaid).toHaveBeenCalledWith(owner, "d1");
    expect(vi.mocked(usage.recordCost).mock.calls[0][1]).toBe("upscale");
  });

  it("같은 디자인을 고친 뒤 다시: 키우기는 하되 빼지 않는다 (디자인 하나 = 1번)", async () => {
    vi.mocked(designs.getDesign).mockResolvedValue({ id: "d1", hqPaid: true } as never);
    expect((await call()).status).toBe(200);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
    expect(gen.upscaleImage).toHaveBeenCalledTimes(1);
  });

  it("똑같은 그림이면 저장한 것을 돌려주고 다시 키우지 않는다", async () => {
    vi.mocked(designs.assetExists).mockResolvedValue(true);
    expect((await call()).status).toBe(200);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
    expect(gen.upscaleImage).not.toHaveBeenCalled();
  });

  it("키우다 실패하면 뺀 것을 돌려주고 표시하지 않는다", async () => {
    vi.mocked(gen.upscaleImage).mockRejectedValueOnce(new gen.ImageGenError("api"));
    expect((await call()).status).toBe(502);
    expect(credits.refundCredits).toHaveBeenCalled();
    expect(designs.markHqPaid).not.toHaveBeenCalled();
  });
});
