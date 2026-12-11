import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * 결과 뒤 대화 (대화 에이전트 2단계, 2026-12-03): 로그인한 사람만 · 계정 하루 100 · 전체는 만들기 대화와 같은 통 3,000.
 * 넘거나 실패하면 오류 없이 result null (화면은 예전 디테일 수정 그대로). 제한 열쇠에 이메일 같은 개인정보를 넣지 않음.
 */
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn() }));
vi.mock("@/lib/auto/analyze", () => ({ isAiConfigured: () => true }));
vi.mock("@/lib/auto/resultTalk", () => ({ resultTalk: vi.fn() }));
vi.mock("@/lib/taste/store", () => ({
  getTaste: vi.fn(async () => ({ picks: [], look: null })),
  keepPicks: vi.fn(),
}));
vi.mock("@/lib/admin/usage", () => ({ recordCost: vi.fn(), recordUsage: vi.fn() }));

const session = await import("@/lib/auth/session");
const limits = await import("@/lib/security/rateLimit");
const ai = await import("@/lib/auto/resultTalk");
const tastes = await import("@/lib/taste/store");
const { POST } = await import("./route");

const owner: SessionUser = {
  uid: "u1",
  role: "owner",
  name: "",
  email: "boss@example.com",
  phone: "",
  createdAt: "",
};
const plan = {
  kind: "edit",
  reply: "가격을 9,500원으로 바꿀게요.",
  changes: [{ from: "순대국밥 9,000원", to: "순대국밥 9,500원" }],
  add: [],
  instruction: "",
  size: "",
};
const post = (body: Record<string, unknown>) =>
  new Request("http://localhost:3000/api/auto/result-talk", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
    },
    body: JSON.stringify(body),
  });
const keys = () => vi.mocked(limits.rateLimit).mock.calls.map((c) => c[0]);

beforeEach(() => {
  vi.mocked(session.getSessionUser).mockReset().mockResolvedValue(owner);
  vi.mocked(limits.rateLimit)
    .mockReset()
    .mockResolvedValue({ ok: true, remaining: 1, retryAfter: 0 } as never);
  vi.mocked(ai.resultTalk)
    .mockReset()
    .mockResolvedValue({ plan, tastes: [] } as never);
  vi.mocked(tastes.keepPicks).mockReset();
});

describe("POST /api/auto/result-talk", () => {
  it("로그인 전이면 401", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(null);
    expect((await POST(post({ text: "가격 9500원으로" }))).status).toBe(401);
    expect(ai.resultTalk).not.toHaveBeenCalled();
  });

  it("로그인하면 할 일을 돌려줌 (원가 숫자 없음), 횟수는 계정 id · 전체 통으로", async () => {
    const res = await POST(
      post({
        text: "가격 9500원으로 바꿔 줘",
        lines: ["순대국밥 9,000원"],
        look: "사진 크게",
        aspect: "3:4",
        sizes: [{ id: "1:1", name: "인스타 피드 1:1" }],
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, result: plan });
    expect(keys()).toEqual(["talk:user:u1", "understand:global"]);
  });

  it("말에 드러난 취향을 남기고 새로 남긴 것만 알려 줌, 못 남겨도 답은 그대로", async () => {
    vi.mocked(ai.resultTalk).mockResolvedValue({ plan, tastes: ["bg-light"] } as never);
    vi.mocked(tastes.getTaste).mockResolvedValueOnce({ picks: ["no-red"], look: null });
    vi.mocked(tastes.keepPicks).mockResolvedValueOnce({
      picks: ["no-red", "bg-light"],
      look: null,
    });
    expect(await (await POST(post({ text: "배경이 어두워요" }))).json()).toEqual({
      ok: true,
      result: plan,
      taste: { picks: ["no-red", "bg-light"], look: null },
      learned: ["bg-light"],
    });
    vi.mocked(tastes.keepPicks).mockRejectedValueOnce(new Error("db"));
    expect(await (await POST(post({ text: "배경이 어두워요" }))).json()).toEqual({
      ok: true,
      result: plan,
    });
  });

  it("계정 하루 횟수를 넘으면 조용히 null (글 AI 를 부르지 않음)", async () => {
    vi.mocked(limits.rateLimit).mockImplementation(
      async (key: string) =>
        ({ ok: !key.startsWith("talk:user:"), remaining: 0, retryAfter: 60 }) as never,
    );
    expect(await (await POST(post({ text: "배경 밝게" }))).json()).toEqual({
      ok: true,
      result: null,
    });
    expect(ai.resultTalk).not.toHaveBeenCalled();
  });

  it("글 AI 가 실패해도 오류 없이 null", async () => {
    vi.mocked(ai.resultTalk).mockRejectedValue(new Error("api"));
    expect(await (await POST(post({ text: "배경 밝게" }))).json()).toEqual({
      ok: true,
      result: null,
    });
  });

  it("크기 id 꼴이 아니면 400", async () => {
    expect(
      (await POST(post({ text: "인스타 크기로", sizes: [{ id: "big", name: "x" }] }))).status,
    ).toBe(400);
  });
});
