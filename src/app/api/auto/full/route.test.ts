import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";

/**
 * P-008 R3 (2026-11-25): 쿠폰 칸이 0 이면 "다시 만들기" 등이 표시 없이 150씩 빠졌다 →
 * ① ticketOnly 로 보내면 쿠폰이 없을 때 크레딧을 빼지 않고 409 (남은 칸 0) ② 응답마다 남은 칸 수(rendersLeft)를 싣는다.
 */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/credits/credits", () => ({ chargeCredits: vi.fn(), refundCredits: vi.fn(), creditsForResponse: vi.fn(() => ({ credits: 100 })), ticketRendersLeft: vi.fn(), getCreditStatus: vi.fn() }));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/auto/imageGen", () => ({ isImageConfigured: () => true }));
vi.mock("@/lib/auto/fullRender", () => ({ FULL_ASPECTS: ["1:1", "4:5", "3:4", "16:9", "9:16"], fullRender: vi.fn() }));
vi.mock("@/lib/admin/usage", () => ({ recordCost: vi.fn() }));
vi.mock("@/lib/auto/freeMark", () => ({ freeMark: vi.fn(async (x: string) => x) }));

const guards = await import("@/lib/auth/guards");
const credits = await import("@/lib/credits/credits");
const render = await import("@/lib/auto/fullRender");
const usage = await import("@/lib/admin/usage");
const { POST } = await import("./route");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const TICKET = "abcdefghijklmnopqrstuvwxyz";
const request = (extra: Record<string, unknown> = {}) =>
  new Request("http://localhost:3000/api/auto/full", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" },
    body: JSON.stringify({ ticket: TICKET, image: "data:image/png;base64,AAAA", texts: ["제육볶음 정식"], look: "bleed", aspect: "3:4", ...extra }),
  });

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(credits.chargeCredits).mockReset();
  vi.mocked(credits.ticketRendersLeft).mockReset().mockResolvedValue(1);
  vi.mocked(usage.recordCost).mockReset();
  vi.mocked(render.fullRender).mockReset().mockResolvedValue({ image: "data:image/png;base64,BBBB", checked: true, textOk: true, missing: [], extraNumbers: [], priceIssues: [], seen: [] } as never);
});

describe("POST /api/auto/full — 표시 없는 차감 막기 (R3)", () => {
  it("ticketOnly 를 chargeCredits 에 넘긴다", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({ action: "redraw", credits: 0, ticket: { id: TICKET, kind: "render" }, status: { plan: "starter", balance: 100, unlimited: false } });
    await POST(request({ ticketOnly: true }));
    expect(vi.mocked(credits.chargeCredits).mock.calls[0]).toEqual([owner, "redraw", TICKET, { ticketOnly: true }]);
  });

  it("쿠폰 칸이 없으면 409 + rendersLeft 0, 크레딧·원가 기록 없음", async () => {
    vi.mocked(credits.chargeCredits).mockRejectedValue(new HttpError(409, "invalid_request", "무료로 쓸 수 있는 횟수를 이미 썼어요."));
    const res = await POST(request({ ticketOnly: true }));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ ok: false, rendersLeft: 0 });
    expect(credits.refundCredits).not.toHaveBeenCalled();
    expect(usage.recordCost).not.toHaveBeenCalled();
  });

  it("그린 뒤 응답에 남은 칸 수", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({ action: "redraw", credits: 0, ticket: { id: TICKET, kind: "render" }, status: { plan: "starter", balance: 100, unlimited: false } });
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, rendersLeft: 1 });
  });

  it("글자 검사에서 떨어져 돌려준 뒤에도 남은 칸 수", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({ action: "redraw", credits: 0, ticket: { id: TICKET, kind: "render" }, status: { plan: "starter", balance: 100, unlimited: false } });
    vi.mocked(render.fullRender).mockResolvedValue({ image: "", checked: true, textOk: false, missing: ["x"], extraNumbers: [], priceIssues: [], seen: [] } as never);
    vi.mocked(credits.ticketRendersLeft).mockResolvedValue(2);
    const res = await POST(request());
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ ok: false, code: "text_check", rendersLeft: 2 });
  });
});

// P-018 A1 (2026-11-28 팀장 점검): 수정 화면 "이 크기로 다시 그리기"의 인쇄용 등급 잠금이 화면에만 있었다
describe("POST /api/auto/full — 이 크기로 다시 그리기 등급 잠금 (A1)", () => {
  it("인쇄용 고화질을 못 쓰는 등급이면 403, 빼지도 그리지도 않음", async () => {
    vi.mocked(credits.getCreditStatus).mockResolvedValue({ plan: "free", balance: 300, unlimited: false } as never);
    const res = await POST(request({ ticket: undefined, resize: true }));
    expect(res.status).toBe(403);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
    expect(render.fullRender).not.toHaveBeenCalled();
  });

  it("쓸 수 있는 등급이면 그린다", async () => {
    vi.mocked(credits.getCreditStatus).mockResolvedValue({ plan: "starter", balance: 300, unlimited: false } as never);
    vi.mocked(credits.chargeCredits).mockResolvedValue({ action: "redraw", credits: 150, status: { plan: "starter", balance: 150, unlimited: false } });
    const res = await POST(request({ ticket: undefined, resize: true }));
    expect(res.status).toBe(200);
  });
});
