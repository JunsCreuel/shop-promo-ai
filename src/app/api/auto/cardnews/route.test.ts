import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/** 카드뉴스는 로그인한 손님 모두 (2026-12-04 대표 "카드뉴스랑 병원업종도 열어주고"): 대화만 열리고, 계정 하루 20번 */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/credits/credits", () => ({ getCreditStatus: vi.fn(async () => ({ unlimited: false })) }));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/admin/usage", () => ({ recordCost: vi.fn(), recordUsage: vi.fn() }));
vi.mock("@/lib/auto/analyze", () => ({ AUTO_MODEL: "m", getClient: vi.fn(), isAiConfigured: () => true }));
vi.mock("@/lib/auto/cardNewsAgent", async (original) => ({ ...(await original<typeof import("@/lib/auto/cardNewsAgent")>()), talkCardNews: vi.fn(async () => ({ reply: "좋아요.", chips: [], style: null, pages: null, looks: null })) }));

const guards = await import("@/lib/auth/guards");
const limits = await import("@/lib/security/rateLimit");
const agent = await import("@/lib/auto/cardNewsAgent");
const { POST } = await import("./route");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const post = (body: unknown) =>
  POST(new Request("http://localhost:3000/api/auto/cardnews", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" }, body: JSON.stringify(body) }));

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(limits.rateLimit).mockReset().mockResolvedValue({ ok: true } as Awaited<ReturnType<typeof limits.rateLimit>>);
});

describe("POST /api/auto/cardnews — 일반 회원", () => {
  it("대화는 쓸 수 있고, 계정 하루 20번 · 손님 전체 500번을 센다", async () => {
    const res = await post({ action: "talk", talk: [{ who: "me", text: "겨울 니트 세탁법" }] });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, reply: "좋아요.", chips: [], style: null, pages: null, looks: null });
    expect(limits.rateLimit).toHaveBeenCalledWith("cardnews:user:u1", 20, 86400);
    expect(limits.rateLimit).toHaveBeenCalledWith("cardnews:guests", 500, 86400);
  });

  it("예전 질문지 방식은 쓸 수 없다", async () => {
    expect((await post({ action: "understand", text: "니트" })).status).toBe(403);
  });

  it("하루 횟수를 다 쓰면 만들지 않는다", async () => {
    vi.mocked(agent.talkCardNews).mockClear();
    vi.mocked(limits.rateLimit).mockImplementation(async (key) => ({ ok: !key.startsWith("cardnews:user") }) as Awaited<ReturnType<typeof limits.rateLimit>>);
    expect((await post({ action: "talk", talk: [{ who: "me", text: "니트" }] })).status).toBe(429);
    expect(agent.talkCardNews).not.toHaveBeenCalled();
  });
});

describe("사진을 부탁하는 말", () => {
  it("글 AI 가 길게 써도 정해 둔 말로 묻는다", () => {
    expect(agent.askLine("말차라떼를 매장에 비치된 사진으로 보여 드리면 좋은데, 올려 주실 사진이 있으신가요?", ["사진 없이 진행"])).toBe("어떤 사진으로 제작을 원하시나요?");
    expect(agent.askLine("어떤 주제로 제작을 원하시나요?", ["세탁법", "보관법"])).toBe("어떤 주제로 제작을 원하시나요?");
  });
});
