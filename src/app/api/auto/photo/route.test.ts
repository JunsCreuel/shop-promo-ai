import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * P-008 R1 (2026-11-25 팀장 결정, 요금제팀 P-003 발견): 무료 체험은 "홍보물 하나"(약관 제5조·FAQ)인데 사진 편집(배경 지우기 50 · 선명하게 50 · 스튜디오 200)이
 * 체험 몫 300 을 그대로 빼서, 먼저 누르면 체험 포스터를 못 만들었다 → 체험 계정은 서버에서 "화면용·인쇄용 전용"으로 막고 크레딧을 빼지 않는다.
 */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/credits/credits", () => ({
  chargeCredits: vi.fn(),
  refundCredits: vi.fn(),
  creditsForResponse: vi.fn(() => ({ credits: 0 })),
  getCreditStatus: vi.fn(),
}));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/auto/imageGen", () => ({ isImageConfigured: () => true }));
vi.mock("@/lib/auto/photoEdit", () => ({
  PHOTO_TOOLS: { cutout: "photoCut", sharpen: "photoSharp", studio: "photoStudio" },
  editPhoto: vi.fn(async () => "data:image/png;base64,AAAA"),
}));

const guards = await import("@/lib/auth/guards");
const credits = await import("@/lib/credits/credits");
const { POST } = await import("./route");

const owner: SessionUser = {
  uid: "u1",
  role: "owner",
  name: "",
  email: "",
  phone: "",
  createdAt: "",
};
const request = () =>
  new Request("http://localhost:3000/api/auto/photo", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
    },
    body: JSON.stringify({ image: "data:image/png;base64,AAAA", tool: "cutout" }),
  });

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(credits.chargeCredits)
    .mockReset()
    .mockResolvedValue({ action: "photoCut", credits: 50, ticket: null } as never);
});

describe("POST /api/auto/photo — 무료 체험 잠금", () => {
  it("체험 계정은 403 '화면용·인쇄용 전용', 크레딧을 빼지 않는다", async () => {
    vi.mocked(credits.getCreditStatus).mockResolvedValue({
      plan: "free",
      balance: 300,
      unlimited: false,
    });
    const res = await POST(request());
    expect(res.status).toBe(403);
    expect((await res.json()).message).toContain("유료 전용");
    expect(credits.chargeCredits).not.toHaveBeenCalled();
  });

  it("유료 등급·관리자는 그대로 쓴다", async () => {
    vi.mocked(credits.getCreditStatus).mockResolvedValue({
      plan: "starter",
      balance: 2000,
      unlimited: false,
    });
    expect((await POST(request())).status).toBe(200);
    vi.mocked(credits.getCreditStatus).mockResolvedValue({
      plan: "free",
      balance: 0,
      unlimited: true,
    });
    expect((await POST(request())).status).toBe(200);
    expect(credits.chargeCredits).toHaveBeenCalledTimes(2);
  });
});
