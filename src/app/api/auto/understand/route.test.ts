import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * 진짜 문답 손님에게 열기 (P-023, 2026-12-01 대표 "손님이 문답하는 형식으로 진행할 거야"):
 * 로그인 전에도 200 — 대신 같은 연결 하루 30 · 계정 하루 100 · 전체 하루 3,000 · 글 400자. 넘으면 오류 없이 result null (화면은 지금 규칙 흐름).
 * 제한 열쇠에 이메일 같은 개인정보를 넣지 않고, 원가 숫자는 관리자 응답에만.
 */
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn() }));
vi.mock("@/lib/auto/analyze", () => ({ isAiConfigured: () => true }));
vi.mock("@/lib/auto/understand", () => ({ understand: vi.fn() }));
vi.mock("@/lib/admin/usage", () => ({
  recordCost: vi.fn(),
  recordUsage: vi.fn(),
  recordAnonUsage: vi.fn(),
}));

const session = await import("@/lib/auth/session");
const limits = await import("@/lib/security/rateLimit");
const ai = await import("@/lib/auto/understand");
const usage = await import("@/lib/admin/usage");
const { POST } = await import("./route");

const owner: SessionUser = {
  uid: "u1",
  role: "owner",
  name: "",
  email: "boss@example.com",
  phone: "",
  createdAt: "",
};
const manager: SessionUser = { ...owner, uid: "m1", role: "manager", email: "admin@example.com" };
const post = (text: string) =>
  new Request("http://localhost:3000/api/auto/understand", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
      "x-forwarded-for": "203.0.113.7",
    },
    body: JSON.stringify({ text }),
  });
const keys = () => vi.mocked(limits.rateLimit).mock.calls.map((c) => c[0]);

beforeEach(() => {
  vi.mocked(session.getSessionUser).mockReset().mockResolvedValue(null);
  vi.mocked(limits.rateLimit)
    .mockReset()
    .mockResolvedValue({ ok: true, remaining: 1, retryAfter: 0 } as never);
  vi.mocked(ai.understand)
    .mockReset()
    .mockResolvedValue({
      fills: { industry: "food" },
      kind: "order",
      reply: "",
      answers: true,
      changes: [],
      make: false,
      design: [],
    });
  vi.mocked(usage.recordAnonUsage).mockReset();
  vi.mocked(usage.recordUsage).mockReset();
});

describe("POST /api/auto/understand — 손님에게 엶", () => {
  it("로그인 없이 부르면 200 (제한 안), 원가 숫자는 없음, 횟수는 이름 없이 셈", async () => {
    const res = await POST(post("12월 1일 오픈 포스터 만들고 싶어"));
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j).toEqual({
      ok: true,
      result: { industry: "food" },
      talk: { kind: "order", reply: "", answers: true, changes: [], make: false, design: [] },
    });
    expect(keys()).toEqual(["understand:ip:203.0.113.7", "understand:global"]);
    expect(usage.recordAnonUsage).toHaveBeenCalledWith("understand");
  });

  it("같은 연결 31번째 (제한 넘음): 오류 없이 result null, 글 AI 는 부르지 않음", async () => {
    vi.mocked(limits.rateLimit).mockImplementation(
      async (key: string) =>
        ({ ok: !key.startsWith("understand:ip:"), remaining: 0, retryAfter: 60 }) as never,
    );
    const res = await POST(post("알아서 해 줘"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, result: null });
    expect(ai.understand).not.toHaveBeenCalled();
  });

  it("전체 하루 3,000번을 넘어도 조용히 null", async () => {
    vi.mocked(limits.rateLimit).mockImplementation(
      async (key: string) =>
        ({ ok: key !== "understand:global", remaining: 0, retryAfter: 60 }) as never,
    );
    expect(await (await POST(post("오픈 포스터"))).json()).toEqual({ ok: true, result: null });
  });

  it("글이 400자를 넘으면 400", async () => {
    const res = await POST(post("가".repeat(401)));
    expect(res.status).toBe(400);
    expect(ai.understand).not.toHaveBeenCalled();
  });

  it("로그인한 손님은 계정 id 로 하루 100번 — 열쇠에 이메일 같은 개인정보 없음", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(owner);
    await POST(post("오픈 포스터"));
    expect(keys()).toEqual(["understand:user:u1", "understand:global"]);
    expect(keys().join(" ")).not.toContain("@");
    expect(usage.recordUsage).toHaveBeenCalledWith(owner, "understand");
  });

  it("관리자는 세지 않고 원가 숫자를 받음", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(manager);
    const j = await (await POST(post("오픈 포스터"))).json();
    expect(limits.rateLimit).not.toHaveBeenCalled();
    expect(j.cost).toBeDefined();
  });

  it("글 AI 가 실패하면 오류 없이 null", async () => {
    vi.mocked(ai.understand).mockRejectedValue(new Error("api"));
    const res = await POST(post("오픈 포스터"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, result: null });
  });
});
