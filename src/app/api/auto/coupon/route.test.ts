import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/** P-008 R1: 쿠폰 다운로드(100)도 체험 몫을 먹어 체험 포스터를 못 만들게 했다 → 체험 계정은 "화면용·인쇄용 전용", 크레딧을 빼지 않는다 */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/credits/credits", () => ({
  chargeCredits: vi.fn(),
  creditsForResponse: vi.fn(() => ({ credits: 0 })),
  getCreditStatus: vi.fn(),
}));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/components/auto-banner/productRules", () => ({ COUPON_OPEN: true }));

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
  new Request("http://localhost:3000/api/auto/coupon", {
    method: "POST",
    headers: { origin: "http://localhost:3000", host: "localhost:3000" },
  });

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(credits.chargeCredits)
    .mockReset()
    .mockResolvedValue({ action: "coupon", credits: 100, ticket: null } as never);
});

describe("POST /api/auto/coupon — 무료 체험 잠금", () => {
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

  it("유료 등급은 그대로", async () => {
    vi.mocked(credits.getCreditStatus).mockResolvedValue({
      plan: "starter",
      balance: 2000,
      unlimited: false,
    });
    expect((await POST(request())).status).toBe(200);
    expect(credits.chargeCredits).toHaveBeenCalledTimes(1);
  });
});
