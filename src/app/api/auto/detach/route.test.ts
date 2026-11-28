import { describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/** P-016 (2026-11-28 대표 "물건 떼기 그냥 없애"): 손님 화면에서 뺐고, 서버는 지우지 않고 관리자만 부를 수 있게 */
vi.mock("@/lib/firebase/admin", () => {
  const stub: unknown = new Proxy(function () {}, { get: (_t, k) => (k === "then" ? undefined : stub), apply: () => stub });
  return { db: stub, auth: stub, bucket: stub, adminApp: stub };
});
const owner: SessionUser = { uid: "owner-1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn(async () => owner) }));
const charge = vi.fn();
vi.mock("@/lib/credits/credits", () => ({ chargeCredits: charge, refundCredits: vi.fn(), creditsForResponse: () => ({}) }));

const { POST } = await import("./route");

describe("POST /api/auto/detach", () => {
  it("손님(관리자가 아님)은 부를 수 없고 횟수도 안 줄어든다", async () => {
    const req = new Request("http://localhost/api/auto/detach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: "data:image/png;base64,AA", x: 1, y: 1 }) });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(charge).not.toHaveBeenCalled();
  });
});
