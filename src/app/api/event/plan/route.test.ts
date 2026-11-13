import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/** POST /api/event/plan 단위 테스트 (로그인·Firestore·Claude 는 가짜) */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/auto/analyze", () => ({ isAiConfigured: () => true, AUTO_MODEL: "claude-sonnet-5-5", getClient: vi.fn() }));
vi.mock("@/lib/admin/usage", () => ({ recordUsage: vi.fn(), recordTime: vi.fn() }));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn() }));
vi.mock("@/lib/event/plan", () => ({ generatePlan: vi.fn() }));
vi.mock("@/lib/event/store", () => ({ EVENT_ID_RE: /^[A-Za-z0-9]{10,40}$/, getEventForUser: vi.fn(), savePlanRecord: vi.fn() }));

const guards = await import("@/lib/auth/guards");
const rl = await import("@/lib/security/rateLimit");
const planMod = await import("@/lib/event/plan");
const store = await import("@/lib/event/store");
const { POST } = await import("./route");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const found = {
  storeId: "s1",
  store: { name: "라온", area: "용호동", phone: "01012345678", address: "", naverBookingUrl: "", country: "KR", language: "ko", industry: "beauty", ownerUid: "u1", memberUids: ["u1"], createdAt: "", updatedAt: "" },
  event: { kind: "first_visit", status: "draft", input: { kind: "first_visit", treatments: [{ name: "수분 관리", regularPrice: 70000, eventPrice: 39000 }], target: "첫 방문", startDate: null, endDate: "2099-12-31", booking: "naver", intro: "", notice: "" }, facts: {}, createdBy: "u1", updatedBy: "u1", createdAt: "", updatedAt: "" },
};
const req = (data: unknown) =>
  new Request("http://localhost:3000/api/event/plan", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" }, body: JSON.stringify(data) });

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(rl.rateLimit).mockReset().mockResolvedValue({ ok: true, remaining: 9, retryAfterSec: 0 });
  vi.mocked(store.getEventForUser).mockReset().mockResolvedValue(found as never);
  vi.mocked(store.savePlanRecord).mockReset().mockResolvedValue();
  vi.mocked(planMod.generatePlan).mockReset();
});

describe("POST /api/event/plan", () => {
  it("통과하면 결과를 돌려주고 원가와 함께 기록한다 (크레딧 차감 없음)", async () => {
    vi.mocked(planMod.generatePlan).mockResolvedValue({ ok: true, plan: { ig_feed: { caption: "x", hashtags: [] } }, attempts: [{ failures: [], costUsd: 0.02, ms: 1000 }], costUsd: 0.02, ms: 1000, promptVersion: "v", model: "m" });
    const res = await POST(req({ eventId: "event12345" }));
    expect(res.status).toBe(200);
    const rec = vi.mocked(store.savePlanRecord).mock.calls[0][2];
    expect(rec).toMatchObject({ ok: true, costUsd: 0.02, attempts: 1, by: "u1" });
    // 표기는 지금 가게 정보로 다시 만든다
    expect(vi.mocked(planMod.generatePlan).mock.calls[0][0].facts.phone).toBe("010-1234-5678");
    expect(vi.mocked(rl.rateLimit).mock.calls[0]).toEqual(["eventplan:uid:u1", 10, 86400]);
  });

  it("하루 10번을 넘으면 429, AI 를 부르지 않음", async () => {
    vi.mocked(rl.rateLimit).mockResolvedValueOnce({ ok: false, remaining: 0, retryAfterSec: 100 });
    const res = await POST(req({ eventId: "event12345" }));
    expect(res.status).toBe(429);
    expect(planMod.generatePlan).not.toHaveBeenCalled();
  });

  it("남의 행사·없는 행사는 404", async () => {
    vi.mocked(store.getEventForUser).mockResolvedValue(null);
    const res = await POST(req({ eventId: "event12345" }));
    expect(res.status).toBe(404);
  });

  it("두 번 다 떨어지면 502, 실패도 기록 (손님에게는 이유를 안 보임)", async () => {
    vi.mocked(planMod.generatePlan).mockResolvedValue({ ok: false, reason: "failed", failures: [{ code: "missing_price", channel: "ig_feed", field: "caption", detail: "39,000원" }], attempts: [], costUsd: 0.05, ms: 2000, promptVersion: "v", model: "m" });
    const res = await POST(req({ eventId: "event12345" }));
    expect(res.status).toBe(502);
    expect((await res.json()).failures).toBeUndefined();
    expect(vi.mocked(store.savePlanRecord).mock.calls[0][2]).toMatchObject({ ok: false, reason: "failed", costUsd: 0.05 });
  });
});
