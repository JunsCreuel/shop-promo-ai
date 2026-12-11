import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/** 카드뉴스 API: 손님에게 닫힘 (관리자 도구) */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/credits/credits", () => ({
  getCreditStatus: vi.fn(async () => ({ unlimited: false })),
}));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/admin/usage", () => ({ recordCost: vi.fn(), recordUsage: vi.fn() }));
vi.mock("@/lib/auto/analyze", () => ({
  AUTO_MODEL: "m",
  getClient: vi.fn(),
  isAiConfigured: () => true,
}));
vi.mock("@/lib/auto/cardNewsAgent", async (original) => ({
  ...(await original<typeof import("@/lib/auto/cardNewsAgent")>()),
  talkCardNews: vi.fn(async () => ({
    reply: "좋아요.",
    chips: [],
    style: null,
    pages: null,
    looks: null,
  })),
}));

const guards = await import("@/lib/auth/guards");
const limits = await import("@/lib/security/rateLimit");
const agent = await import("@/lib/auto/cardNewsAgent");
const { POST } = await import("./route");

const owner: SessionUser = {
  uid: "u1",
  role: "owner",
  name: "",
  email: "",
  phone: "",
  createdAt: "",
};
const post = (body: unknown) =>
  POST(
    new Request("http://localhost:3000/api/auto/cardnews", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        host: "localhost:3000",
      },
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(limits.rateLimit)
    .mockReset()
    .mockResolvedValue({ ok: true } as Awaited<ReturnType<typeof limits.rateLimit>>);
});

describe("POST /api/auto/cardnews — 일반 회원", () => {
  // 사이트는 손님에게 무료 체험만 (lib/site/areas.ts) → 카드뉴스는 관리자 도구 (CARDS_OPEN false)
  it("카드뉴스 대화는 쓸 수 없고 횟수도 세지 않는다", async () => {
    vi.mocked(agent.talkCardNews).mockClear();
    expect(
      (await post({ action: "talk", talk: [{ who: "me", text: "겨울 니트 세탁법" }] })).status,
    ).toBe(403);
    expect(agent.talkCardNews).not.toHaveBeenCalled();
    expect(limits.rateLimit).not.toHaveBeenCalled();
  });
});

describe("사진을 부탁하는 말", () => {
  it("글 AI 가 길게 써도 정해 둔 말로 묻는다", () => {
    expect(
      agent.askLine(
        "말차라떼를 매장에 비치된 사진으로 보여 드리면 좋은데, 올려 주실 사진이 있으신가요?",
        ["사진 없이 진행"],
      ),
    ).toBe("어떤 사진으로 제작을 원하시나요?");
    expect(agent.askLine("어떤 주제로 제작을 원하시나요?", ["세탁법", "보관법"])).toBe(
      "어떤 주제로 제작을 원하시나요?",
    );
  });
});
