import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";

/** 관리자 세트 기획 시험: 관리자만, 돌고 있으면 다시 못 돌림, 끝나면 잠금 풀림 */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/auto/analyze", () => ({ isAiConfigured: () => true, AUTO_MODEL: "claude-sonnet-5-5", getClient: vi.fn() }));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn(async () => ({ ok: true, remaining: 1, retryAfterSec: 0 })) }));
vi.mock("@/lib/event/plan", () => ({ PLAN_MODEL: "m", generatePlan: vi.fn(async () => ({ ok: true, plan: {}, attempts: [{ failures: [], costUsd: 0.02, ms: 10 }], costUsd: 0.02, ms: 10, promptVersion: "v", model: "m" })) }));
vi.mock("@/lib/event/evalStore", () => ({ acquireEvalLock: vi.fn(), releaseEvalLock: vi.fn(), isEvalRunning: vi.fn(), listEvalRuns: vi.fn(async () => []), saveEvalRun: vi.fn(async () => "run1") }));

const guards = await import("@/lib/auth/guards");
const ev = await import("@/lib/event/evalStore");
const planMod = await import("@/lib/event/plan");
const { POST } = await import("./route");

const manager: SessionUser = { uid: "m1", role: "manager", name: "", email: "", phone: "", createdAt: "" };
const req = () => new Request("http://localhost:3000/api/admin/event-eval", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" }, body: "{}" });

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(manager);
  vi.mocked(ev.acquireEvalLock).mockReset().mockResolvedValue();
  vi.mocked(ev.releaseEvalLock).mockReset().mockResolvedValue();
  vi.mocked(planMod.generatePlan).mockClear();
});

describe("POST /api/admin/event-eval", () => {
  it("고정 입력 3개를 돌려 저장하고 잠금을 푼다", async () => {
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(planMod.generatePlan).toHaveBeenCalledTimes(3);
    expect(vi.mocked(ev.saveEvalRun).mock.calls[0][0].results).toHaveLength(3);
    expect(ev.releaseEvalLock).toHaveBeenCalled();
  });

  it("관리자가 아니면 403", async () => {
    vi.mocked(guards.requireApiUser).mockRejectedValue(new HttpError(403, "forbidden", "권한 없음"));
    expect((await POST(req())).status).toBe(403);
    expect(planMod.generatePlan).not.toHaveBeenCalled();
  });

  it("이미 돌고 있으면 409, 다시 돌리지 않음", async () => {
    vi.mocked(ev.acquireEvalLock).mockRejectedValue(new HttpError(409, "conflict", "돌고 있음"));
    expect((await POST(req())).status).toBe(409);
    expect(planMod.generatePlan).not.toHaveBeenCalled();
  });
});
