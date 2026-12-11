import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";

/**
 * P-008 R3 (2026-11-25): 쿠폰 칸이 0 이면 "다시 만들기" 등이 표시 없이 150씩 빠졌다 →
 * ① ticketOnly 로 보내면 쿠폰이 없을 때 크레딧을 빼지 않고 409 (남은 칸 0) ② 응답마다 남은 칸 수(rendersLeft)를 싣는다.
 */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/credits/credits", () => ({
  chargeCredits: vi.fn(),
  refundCredits: vi.fn(),
  creditsForResponse: vi.fn(() => ({ credits: 100 })),
  ticketRendersLeft: vi.fn(),
  getCreditStatus: vi.fn(),
}));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/auto/imageGen", () => ({ isImageConfigured: () => true }));
vi.mock("@/lib/auto/fullRender", () => ({
  FULL_ASPECTS: ["1:1", "4:5", "3:4", "16:9", "9:16", "21:9"],
  fullRender: vi.fn(),
}));
vi.mock("@/lib/taste/store", () => ({
  getTaste: vi.fn(async () => ({ picks: [], look: null })),
  keepPicks: vi.fn(),
}));
vi.mock("@/lib/auto/widen", () => ({
  widenDataUrl: vi.fn(async () => "data:image/jpeg;base64,V0lERQ=="),
}));
vi.mock("@/lib/admin/usage", () => ({ recordCost: vi.fn(), recordTells: vi.fn() }));
vi.mock("@/lib/auto/freeMark", () => ({ freeMark: vi.fn(async (x: string) => x) }));
vi.mock("@/lib/designs/designs", () => ({
  slotImage: vi.fn(),
  slotLook: vi.fn(),
  setSlotSize: vi.fn(async () => "/api/designs/design123/asset/0123456789abcdef.jpg"),
}));
vi.mock("@/lib/auto/palette", () => ({
  topColors: vi.fn(async () => ["#AA2211", "#F2E8D5", "#1E1A17"]),
}));

const guards = await import("@/lib/auth/guards");
const credits = await import("@/lib/credits/credits");
const render = await import("@/lib/auto/fullRender");
const usage = await import("@/lib/admin/usage");
const designs = await import("@/lib/designs/designs");
const widenMod = await import("@/lib/auto/widen");
const { POST } = await import("./route");

const owner: SessionUser = {
  uid: "u1",
  role: "owner",
  name: "",
  email: "",
  phone: "",
  createdAt: "",
};
const TICKET = "abcdefghijklmnopqrstuvwxyz";
const request = (extra: Record<string, unknown> = {}) =>
  new Request("http://localhost:3000/api/auto/full", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
    },
    body: JSON.stringify({
      ticket: TICKET,
      image: "data:image/png;base64,AAAA",
      texts: ["제육볶음 정식"],
      look: "bleed",
      aspect: "3:4",
      ...extra,
    }),
  });

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(credits.chargeCredits).mockReset();
  vi.mocked(credits.ticketRendersLeft).mockReset().mockResolvedValue(1);
  vi.mocked(usage.recordCost).mockReset();
  vi.mocked(render.fullRender)
    .mockReset()
    .mockResolvedValue({
      image: "data:image/png;base64,BBBB",
      checked: true,
      textOk: true,
      missing: [],
      extraNumbers: [],
      priceIssues: [],
      seen: [],
    } as never);
});

describe("POST /api/auto/full — 표시 없는 차감 막기 (R3)", () => {
  it("ticketOnly 를 chargeCredits 에 넘긴다", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 0,
      ticket: { id: TICKET, kind: "render" },
      status: { plan: "starter", balance: 100, unlimited: false },
    });
    await POST(request({ ticketOnly: true }));
    expect(vi.mocked(credits.chargeCredits).mock.calls[0]).toEqual([
      owner,
      "redraw",
      TICKET,
      { ticketOnly: true },
    ]);
  });

  it("쿠폰 칸이 없으면 409 + rendersLeft 0, 크레딧·원가 기록 없음", async () => {
    vi.mocked(credits.chargeCredits).mockRejectedValue(
      new HttpError(409, "invalid_request", "무료로 쓸 수 있는 횟수를 이미 썼어요."),
    );
    const res = await POST(request({ ticketOnly: true }));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ ok: false, rendersLeft: 0 });
    expect(credits.refundCredits).not.toHaveBeenCalled();
    expect(usage.recordCost).not.toHaveBeenCalled();
  });

  it("그린 뒤 응답에 남은 칸 수", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 0,
      ticket: { id: TICKET, kind: "render" },
      status: { plan: "starter", balance: 100, unlimited: false },
    });
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, rendersLeft: 1 });
  });

  it("글자 검사에서 떨어져 돌려준 뒤에도 남은 칸 수", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 0,
      ticket: { id: TICKET, kind: "render" },
      status: { plan: "starter", balance: 100, unlimited: false },
    });
    vi.mocked(render.fullRender).mockResolvedValue({
      image: "",
      checked: true,
      textOk: false,
      missing: ["x"],
      extraNumbers: [],
      priceIssues: [],
      seen: [],
    } as never);
    vi.mocked(credits.ticketRendersLeft).mockResolvedValue(2);
    const res = await POST(request());
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const res2 = await POST(request());
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ ok: false, code: "text_check", rendersLeft: 2 });
    // 한 줄 로그: 종류·개수만, 사장님이 적은 글은 없음 (P-018)
    expect(res2.status).toBe(422);
    const line =
      warn.mock.calls.map((c) => c.join(" ")).find((t) => t.includes("[auto/full] 422")) ?? "";
    expect(line).toContain('"missing":1');
    expect(line).not.toContain("제육볶음");
    warn.mockRestore();
  });
});

// P-018 A1 (2026-11-28 팀장 점검): 수정 화면 "이 크기로 다시 그리기"의 인쇄용 등급 잠금이 화면에만 있었다
describe("POST /api/auto/full — 이 크기로 다시 그리기 등급 잠금 (A1)", () => {
  it("인쇄용 고화질을 못 쓰는 등급이면 403, 빼지도 그리지도 않음", async () => {
    vi.mocked(credits.getCreditStatus).mockResolvedValue({
      plan: "free",
      balance: 300,
      unlimited: false,
    } as never);
    const res = await POST(request({ ticket: undefined, resize: true }));
    expect(res.status).toBe(403);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
    expect(render.fullRender).not.toHaveBeenCalled();
  });

  it("쓸 수 있는 등급이면 그린다", async () => {
    vi.mocked(credits.getCreditStatus).mockResolvedValue({
      plan: "starter",
      balance: 300,
      unlimited: false,
    } as never);
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 150,
      status: { plan: "starter", balance: 150, unlimited: false },
    });
    const res = await POST(request({ ticket: undefined, resize: true }));
    expect(res.status).toBe(200);
  });
});

// P-018 C13 (2026-11-28 팀장): 글 고치기 · 이 크기로 다시 그리기는 그 시안의 지금 그림을 고쳐 그린다. 그림은 서버가 손님 디자인에서 읽는다
describe("POST /api/auto/full — 고쳐 그리기 (C13)", () => {
  const revise = {
    designId: "design123",
    slot: 1,
    texts: ["제육볶음 정식", "9,000원"],
    aspect: "3:4",
  };
  const paid = {
    action: "redraw",
    credits: 150,
    status: { plan: "starter", balance: 150, unlimited: false },
  } as never;

  it("저장된 시안 그림을 서버가 읽어 fullRender 에 넘긴다", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    vi.mocked(designs.slotImage)
      .mockReset()
      .mockResolvedValue({ buf: Buffer.from("x"), type: "image/jpeg" });
    const res = await POST(request({ ticket: undefined, revise }));
    expect(res.status).toBe(200);
    expect(designs.slotImage).toHaveBeenCalledWith(owner, "design123", 1);
    expect(vi.mocked(render.fullRender).mock.calls[0][0].revise).toEqual({
      image: `data:image/jpeg;base64,${Buffer.from("x").toString("base64")}`,
      texts: revise.texts,
      aspect: "3:4",
    });
  });

  it("무료 체험이면 고쳐 그리기를 쓰지 않는다 (그림도 읽지 않음)", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 0,
      status: { plan: "free", balance: 0, unlimited: false },
    } as never);
    vi.mocked(designs.slotImage).mockReset();
    await POST(request({ ticket: undefined, revise }));
    expect(designs.slotImage).not.toHaveBeenCalled();
    expect(vi.mocked(render.fullRender).mock.calls[0][0].revise).toBeUndefined();
  });

  it("저장된 그림이 없으면 예전처럼 새로 그린다", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    vi.mocked(designs.slotImage).mockReset().mockResolvedValue(null);
    await POST(request({ ticket: undefined, revise }));
    expect(vi.mocked(render.fullRender).mock.calls[0][0].revise).toBeUndefined();
  });

  it("화면이 그림 주소를 보내도 쓰지 않는다 — 그림은 서버가 읽은 것만 (SSRF 막기)", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    vi.mocked(designs.slotImage)
      .mockReset()
      .mockResolvedValue({ buf: Buffer.from("x"), type: "image/jpeg" });
    await POST(
      request({ ticket: undefined, revise: { ...revise, image: "https://evil.example/x.jpg" } }),
    );
    expect(vi.mocked(render.fullRender).mock.calls[0][0].revise?.image).toBe(
      `data:image/jpeg;base64,${Buffer.from("x").toString("base64")}`,
    );
  });
});

// 2026-11-28 팀장: 돈 내고 받은 다른 크기(1:1 등)가 숨은 사본에만 있어 다시 찾을 길이 없었다 → 원본 디자인의 그 칸에 바로 남김
describe("POST /api/auto/full — 다른 크기 결과 남기기", () => {
  const revise = { designId: "design123", slot: 1, texts: ["제육볶음 정식"], aspect: "3:4" };
  it("이 크기로 다시 그리기가 통과하면 원본 디자인 그 칸 · 그 비율에 남긴다", async () => {
    vi.mocked(credits.getCreditStatus).mockResolvedValue({
      plan: "starter",
      balance: 300,
      unlimited: false,
    } as never);
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 150,
      status: { plan: "starter", balance: 150, unlimited: false },
    } as never);
    vi.mocked(designs.slotImage).mockReset().mockResolvedValue(null);
    vi.mocked(designs.setSlotSize).mockClear();
    const res = await POST(request({ ticket: undefined, resize: true, aspect: "1:1", revise }));
    expect(res.status).toBe(200);
    expect(vi.mocked(designs.setSlotSize).mock.calls[0].slice(1, 4)).toEqual([
      "design123",
      1,
      "1:1",
    ]);
  });
  it("결과 화면 글 고치기(resize 아님)는 다른 크기로 남기지 않는다", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 150,
      status: { plan: "starter", balance: 150, unlimited: false },
    } as never);
    vi.mocked(designs.slotImage).mockReset().mockResolvedValue(null);
    vi.mocked(designs.setSlotSize).mockClear();
    await POST(request({ ticket: undefined, revise }));
    expect(designs.setSlotSize).not.toHaveBeenCalled();
  });
});

/** P-024 (2026-11-29 대표 "추천대로 합치기도 진행해"): 두 시안 합치기 · 고른 시안 따라 그리기 — 그림은 서버가 디자인 칸에서 읽음 */
describe("POST /api/auto/full — 합치기 (P-024)", () => {
  const merge = { designId: "design123", bgSlot: 0, textSlot: 1 };
  const paid = {
    action: "redraw",
    credits: 150,
    status: { plan: "starter", balance: 150, unlimited: false },
  } as never;
  const img = (s: string) => ({ buf: Buffer.from(s), type: "image/jpeg" });
  beforeEach(() => {
    vi.mocked(credits.getCreditStatus)
      .mockReset()
      .mockResolvedValue({ plan: "starter", balance: 150, unlimited: false } as never);
    vi.mocked(designs.slotLook).mockReset().mockResolvedValue("bleed");
    vi.mocked(designs.slotImage)
      .mockReset()
      .mockImplementation(async (_u, _id, slot) => img(slot === 0 ? "bg" : "text"));
  });

  it("두 칸 그림을 서버가 읽어 바탕 · 글자 짜임으로 fullRender 에 넘기고, 다시 만들기처럼 1번 차감", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    const res = await POST(request({ ticket: undefined, look: "block", merge }));
    expect(res.status).toBe(200);
    expect(designs.slotLook).toHaveBeenCalledWith(owner, "design123", 0);
    expect(vi.mocked(credits.chargeCredits).mock.calls[0][1]).toBe("redraw");
    const arg = vi.mocked(render.fullRender).mock.calls[0][0];
    expect(arg.merge).toEqual({
      bg: `data:image/jpeg;base64,${Buffer.from("bg").toString("base64")}`,
      text: `data:image/jpeg;base64,${Buffer.from("text").toString("base64")}`,
    });
  });

  it("무료 체험이면 403 — 빼지도 읽지도 그리지도 않음", async () => {
    vi.mocked(credits.getCreditStatus).mockResolvedValue({
      plan: "free",
      balance: 0,
      unlimited: false,
    } as never);
    const res = await POST(request({ ticket: undefined, look: "block", merge }));
    expect(res.status).toBe(403);
    expect((await res.json()).message).toBe("합치기는 유료 전용이에요.");
    expect(credits.chargeCredits).not.toHaveBeenCalled();
    expect(render.fullRender).not.toHaveBeenCalled();
  });

  it("바탕 칸이 사진 디자인이 아니면 400, 같은 칸이면 400, 그림이 없으면 404 — 모두 빼기 전에", async () => {
    vi.mocked(designs.slotLook).mockResolvedValue("block");
    let res = await POST(request({ ticket: undefined, look: "bleed", merge }));
    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe("사진 디자인 시안만 배경으로 쓸 수 있어요.");
    vi.mocked(designs.slotLook).mockResolvedValue("darktable");
    res = await POST(
      request({ ticket: undefined, look: "bleed", merge: { ...merge, textSlot: 0 } }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe("서로 다른 두 시안을 골라 주세요.");
    vi.mocked(designs.slotImage).mockResolvedValue(null);
    res = await POST(request({ ticket: undefined, look: "bleed", merge }));
    expect(res.status).toBe(404);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
    expect(render.fullRender).not.toHaveBeenCalled();
  });
});

describe("POST /api/auto/full — 따라 그리기 (P-024)", () => {
  const paid = {
    action: "redraw",
    credits: 0,
    ticket: { id: TICKET, kind: "render" },
    status: { plan: "starter", balance: 150, unlimited: false },
  } as never;
  beforeEach(() => {
    vi.mocked(designs.slotImage)
      .mockReset()
      .mockResolvedValue({ buf: Buffer.from("liked"), type: "image/jpeg" });
  });

  it("배경이 좋아 = 그 칸 그림을 참고 그림으로, 색이 좋아 = 그 칸에서 뽑은 색만", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    await POST(request({ prefer: { designId: "design123", slot: 2, aspects: ["bg"] } }));
    expect(vi.mocked(render.fullRender).mock.calls[0][0].prefer).toEqual({
      image: `data:image/jpeg;base64,${Buffer.from("liked").toString("base64")}`,
    });
    await POST(request({ prefer: { designId: "design123", slot: 2, aspects: ["color"] } }));
    expect(vi.mocked(render.fullRender).mock.calls[1][0].prefer).toEqual({
      colors: ["#AA2211", "#F2E8D5", "#1E1A17"],
    });
  });

  it("배경이 좋아는 사진 디자인을 그릴 때만 (단색 바탕 디자인은 기법 배경이 이김) — 색은 어느 디자인이든", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    await POST(
      request({
        look: "block",
        prefer: { designId: "design123", slot: 2, aspects: ["bg", "color"] },
      }),
    );
    expect(vi.mocked(render.fullRender).mock.calls[0][0].prefer).toEqual({
      colors: ["#AA2211", "#F2E8D5", "#1E1A17"],
    });
    await POST(
      request({ look: "block", prefer: { designId: "design123", slot: 2, aspects: ["bg"] } }),
    );
    expect(vi.mocked(render.fullRender).mock.calls[1][0].prefer).toBeUndefined();
  });

  it("무료 체험이거나 칸 그림이 없으면 말없이 보통처럼 그린다", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 0,
      status: { plan: "free", balance: 0, unlimited: false },
    } as never);
    let res = await POST(
      request({ prefer: { designId: "design123", slot: 2, aspects: ["bg", "color"] } }),
    );
    expect(res.status).toBe(200);
    expect(vi.mocked(render.fullRender).mock.calls[0][0].prefer).toBeUndefined();
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    vi.mocked(designs.slotImage).mockResolvedValue(null);
    res = await POST(request({ prefer: { designId: "design123", slot: 2, aspects: ["bg"] } }));
    expect(res.status).toBe(200);
    expect(vi.mocked(render.fullRender).mock.calls[1][0].prefer).toBeUndefined();
  });
});

/** P-027 웹배너 (2026-12-01 대표 "보통 웹배너라 하면 이벤트, 온라인 사업자, 쇼핑몰 광고"): 약속 docs/agents/round1/P-027-web-banner.md 3장 */
describe("웹배너 이벤트", () => {
  it("web-… 이벤트 id 와 웹배너 틀을 받아 주인공 줄 꼴로 넘긴다", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 0,
      ticket: { id: TICKET, kind: "render" },
      status: { plan: "starter", balance: 100, unlimited: false },
    });
    const res = await POST(request({ look: "wbcenter", aspect: "16:9", situation: "web-coupon" }));
    expect(res.status).toBe(200);
    const arg = vi.mocked(render.fullRender).mock.calls[0][0];
    expect(arg.look).toBe("wbcenter");
    expect(arg.situation).toEqual({ id: "web-coupon", label: "쿠폰", hero: "number" });
  });
  it("모르는 상황 id 는 예전처럼 상황 없음", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue({
      action: "redraw",
      credits: 0,
      ticket: { id: TICKET, kind: "render" },
      status: { plan: "starter", balance: 100, unlimited: false },
    });
    await POST(request({ situation: "web-nothing" }));
    expect(vi.mocked(render.fullRender).mock.calls[0][0].situation).toBeUndefined();
  });
});

/** P-027 올릴 곳 크기 (2026-12-01 대표 "추천대로" → 팀장 결정 1번: 21:9 를 그려 바탕색으로 이어 늘림) */
describe("웹배너 올릴 곳 크기", () => {
  const paidNow = {
    action: "redraw" as const,
    credits: 0,
    ticket: { id: TICKET, kind: "render" as const },
    status: { plan: "starter" as const, balance: 100, unlimited: false },
  };
  it("카카오 광고 배너: 21:9 로 그리고(가장자리 비우는 줄) 960×300 으로 늘린 그림을 준다", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paidNow);
    vi.mocked(widenMod.widenDataUrl).mockClear();
    const res = await POST(
      request({ look: "wbcenter", aspect: "16:9", place: "kakao", situation: "web-sale" }),
    );
    expect(res.status).toBe(200);
    const arg = vi.mocked(render.fullRender).mock.calls[0][0];
    expect(arg.aspect).toBe("21:9");
    expect(arg.room).toBe("x");
    expect(vi.mocked(widenMod.widenDataUrl).mock.calls[0]).toEqual([
      "data:image/png;base64,BBBB",
      { width: 960, height: 300 },
    ]);
    expect((await res.json()).image).toBe("data:image/jpeg;base64,V0lERQ==");
  });
  it("배달앱 가게 배너는 늘리는 폭이 작아 가장자리 줄 없이, 웹배너 16:9 는 늘리지 않음", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paidNow);
    vi.mocked(widenMod.widenDataUrl).mockClear();
    await POST(request({ look: "wbsplit", aspect: "16:9", place: "delivery" }));
    expect(vi.mocked(render.fullRender).mock.calls[0][0].room).toBeNull();
    expect(vi.mocked(widenMod.widenDataUrl)).toHaveBeenCalledTimes(1);
    await POST(request({ look: "wbsplit", aspect: "16:9", place: "web" }));
    expect(vi.mocked(widenMod.widenDataUrl)).toHaveBeenCalledTimes(1);
  });
  it("늘리는 크기에서 반반 디자인은 빼기 전에 400", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paidNow);
    const res = await POST(request({ look: "wbsplit", aspect: "21:9", place: "mallpc" }));
    expect(res.status).toBe(400);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
    expect(render.fullRender).not.toHaveBeenCalled();
  });
  it("웹배너 이벤트 + 스티커는 컬러 블록으로 바꿔 그린다 (가게 상황이면 그대로)", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paidNow);
    await POST(request({ look: "sticker", aspect: "1:1", situation: "web-coupon" }));
    expect(vi.mocked(render.fullRender).mock.calls[0][0].look).toBe("block");
    await POST(request({ look: "sticker", aspect: "1:1", situation: "cafe-stamp" }));
    expect(vi.mocked(render.fullRender).mock.calls[1][0].look).toBe("sticker");
  });
  // 2026-12-01 R1: 날짜 줄이 두 번 나와도 통과 → 웹배너 틀은 가게 이름 뺀 줄을 모두 한 번만 (서로 품은 줄은 빼고)
  it("웹배너 틀은 가게 이름 · 서로 품은 줄을 뺀 넣을 글을 모두 once 로", async () => {
    vi.mocked(credits.chargeCredits).mockResolvedValue(paidNow);
    await POST(
      request({
        look: "wbsale",
        aspect: "16:9",
        situation: "web-sale",
        shop: "온유 뷰티",
        texts: [
          "봄 뷰티 위크",
          "스킨케어 최대 33%",
          "3월 4일~3월 10일",
          "1+1",
          "머그컵 1+1",
          "온유 뷰티",
        ],
      }),
    );
    expect(vi.mocked(render.fullRender).mock.calls[0][0].once).toEqual([
      "봄 뷰티 위크",
      "스킨케어 최대 33%",
      "3월 4일~3월 10일",
    ]);
    await POST(
      request({
        look: "block",
        aspect: "16:9",
        shop: "온유 뷰티",
        texts: ["봄 뷰티 위크", "온유 뷰티"],
      }),
    );
    expect(vi.mocked(render.fullRender).mock.calls[1][0].once).toEqual([]);
  });
});

// P-031 ① (2026-12-01 계약): 카드배너 여러 장 묶음 — 안쪽 장은 같은 손님 디자인의 표지 칸을 따라 그림
describe("POST /api/auto/full — 카드배너 묶음 (P-031)", () => {
  const manager: SessionUser = { ...owner, uid: "m1", role: "manager" };
  const paid = {
    action: "redraw" as const,
    credits: 0,
    ticket: { id: TICKET, kind: "render" as const },
    status: { plan: "starter" as const, balance: 100, unlimited: false },
  };
  const trial = { ...paid, status: { plan: "free" as const, balance: 0, unlimited: false } };
  const cover = { buf: Buffer.from("cover"), type: "image/jpeg" };
  const series = { designId: "design123", slot: 0 };
  beforeEach(() => {
    vi.mocked(credits.getCreditStatus)
      .mockReset()
      .mockResolvedValue({ plan: "starter", balance: 100, unlimited: false } as never);
    vi.mocked(designs.slotImage).mockReset();
  });
  it("손님에게 열기 전엔 관리자 · 무제한만 — 손님은 빼기 전 403", async () => {
    const res = await POST(request({ look: "cncover", aspect: "4:5" }));
    expect(res.status).toBe(403);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
    vi.mocked(credits.getCreditStatus).mockResolvedValue({
      plan: "pro",
      balance: 0,
      unlimited: true,
    } as never);
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    expect((await POST(request({ look: "cncover", aspect: "4:5" }))).status).toBe(200);
  });
  it("카드는 4:5 · 1:1 만, 묶음 표지는 카드 짜임에만 — 빼기 전 400", async () => {
    vi.mocked(guards.requireApiUser).mockResolvedValue(manager);
    expect((await POST(request({ look: "cninner", aspect: "3:4" }))).status).toBe(400);
    expect((await POST(request({ look: "bleed", aspect: "4:5", series }))).status).toBe(400);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
  });
  it("표지 칸이 없으면 빼기 전 404", async () => {
    vi.mocked(guards.requireApiUser).mockResolvedValue(manager);
    vi.mocked(designs.slotImage).mockResolvedValue(null);
    const res = await POST(request({ look: "cninner", aspect: "4:5", series }));
    expect(res.status).toBe(404);
    expect(credits.chargeCredits).not.toHaveBeenCalled();
    expect(render.fullRender).not.toHaveBeenCalled();
  });
  it("표지 칸을 읽어 참고 그림 + 뽑은 색으로 넘기고, 응답에 series image · 무료 체험이면 색만", async () => {
    vi.mocked(guards.requireApiUser).mockResolvedValue(manager);
    vi.mocked(designs.slotImage).mockResolvedValue(cover);
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    const res = await POST(request({ look: "cninner", aspect: "4:5", series }));
    expect(vi.mocked(designs.slotImage).mock.calls[0]).toEqual([manager, "design123", 0]);
    expect(vi.mocked(render.fullRender).mock.calls[0][0].series).toEqual({
      image: `data:image/jpeg;base64,${cover.buf.toString("base64")}`,
      colors: ["#AA2211", "#F2E8D5", "#1E1A17"],
    });
    expect(await res.json()).toMatchObject({ ok: true, series: "image" });
    vi.mocked(credits.chargeCredits).mockResolvedValue(trial);
    const res2 = await POST(request({ look: "cninner", aspect: "4:5", series }));
    expect(vi.mocked(render.fullRender).mock.calls[1][0].series).toEqual({
      colors: ["#AA2211", "#F2E8D5", "#1E1A17"],
    });
    expect(await res2.json()).toMatchObject({ ok: true, series: "colors" });
  });
  it("카드 짜임은 가게 이름 뺀 넣을 글을 모두 once 로", async () => {
    vi.mocked(guards.requireApiUser).mockResolvedValue(manager);
    vi.mocked(credits.chargeCredits).mockResolvedValue(paid);
    await POST(
      request({
        look: "cnsummary",
        aspect: "4:5",
        shop: "마루 커피",
        texts: ["한 장 요약", "원두는 밀폐 용기에", "마루 커피"],
      }),
    );
    expect(vi.mocked(render.fullRender).mock.calls[0][0].once).toEqual([
      "한 장 요약",
      "원두는 밀폐 용기에",
    ]);
  });
});
