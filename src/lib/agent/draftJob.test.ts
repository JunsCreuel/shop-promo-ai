import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ draw: vi.fn(), mark: vi.fn(), addDraft: vi.fn(), fromChat: vi.fn(), fromDraft: vi.fn(), save: vi.fn(), limit: vi.fn() }));
vi.mock("@/lib/firebase/admin", () => ({ bucket: { file: (name: string) => ({ save: (buf: Buffer) => m.save(name, buf) }) } }));
vi.mock("@/lib/admin/usage", () => ({ recordCost: vi.fn() }));
vi.mock("@/lib/auto/imageGen", () => ({ isImageConfigured: () => true }));
vi.mock("@/lib/auto/draftMark", () => ({ markDraft: m.mark }));
vi.mock("@/lib/auto/posterDraft", () => ({ drawPoster: m.draw }));
vi.mock("@/lib/clients/briefStore", () => ({ briefFromChat: m.fromChat, briefFromDraft: m.fromDraft }));
vi.mock("@/lib/clients/store", () => ({ addDraftProof: m.addDraft, logWork: vi.fn() }));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: m.limit }));

import { DraftInput } from "./draft";
import { startDraft } from "./draftJob";
import { memoryStore } from "./memoryStore";
import { SHOP } from "./testKit";
import type { ToolContext } from "./types";

const ORIGINAL = Buffer.from("original");
const MARKED = Buffer.from("marked");
const spec = DraftInput.parse({ title: "겨울 커트", headline: "겨울 커트", label: "1월 한정", price: "15,000원" });
const ctx = (over: Partial<ToolContext> = {}): ToolContext => ({ client: SHOP, store: memoryStore(), now: new Date(), caller: "owner", ...over });

beforeEach(() => {
  vi.clearAllMocks();
  m.limit.mockResolvedValue({ ok: true });
  m.mark.mockResolvedValue(MARKED);
  m.fromChat.mockResolvedValue(null);
  m.fromDraft.mockResolvedValue(null);
  m.addDraft.mockResolvedValue({ id: "proof1", title: "겨울 커트" });
  m.draw.mockResolvedValue({ image: ORIGINAL, design: { font: "maruburi", composition: "scene-band" }, tries: 1, textOk: true });
});

describe("기초 시안 만들기", () => {
  it("관리 서비스 가게: 워터마크본 · 원본을 같이 두고 제작 요청으로 올린다", async () => {
    const out = await startDraft(spec, ctx());
    expect(out).toMatchObject({ proof: "proof1" });
    expect(m.addDraft).toHaveBeenCalledWith(SHOP.id, "겨울 커트", { marked: MARKED, original: ORIGINAL });
    expect(m.fromDraft.mock.calls[0].slice(0, 2)).toEqual([SHOP.id, "proof1"]);
    expect(m.fromDraft.mock.calls[0][2]).toMatchObject({ words: ["겨울 커트", "1월 한정", "15,000원"], notes: "제목 서체: 마루 부리 Bold" });
  });

  it("무료 가게: 그리지 않고 주문서만 남긴다", async () => {
    const out = await startDraft(spec, ctx({ client: { ...SHOP, paid: false } }));
    expect(typeof out).toBe("string");
    expect(m.draw).not.toHaveBeenCalled();
    expect(m.addDraft).not.toHaveBeenCalled();
    expect(m.fromChat).toHaveBeenCalledOnce();
  });

  it("워터마크를 박지 못하면 원본을 대신 보내지 않는다", async () => {
    m.mark.mockRejectedValue(new Error("x"));
    expect(typeof (await startDraft(spec, ctx()))).toBe("string");
    expect(m.addDraft).not.toHaveBeenCalled();
    expect(m.fromChat).toHaveBeenCalledOnce();
  });

  it("글자가 틀리거나 병원이면 사장님께 시안을 보내지 않는다", async () => {
    m.draw.mockResolvedValueOnce({ image: ORIGINAL, design: { font: "maruburi", composition: "" }, tries: 2, textOk: false });
    await startDraft(spec, ctx());
    await startDraft(spec, ctx({ client: { ...SHOP, industry: "clinic" } }));
    expect(m.draw).toHaveBeenCalledOnce();
    expect(m.addDraft).not.toHaveBeenCalled();
    expect(m.fromChat).toHaveBeenCalledTimes(2);
  });

  it("관리자 시험: 사장님 시안 목록에 넣지 않고 두 장을 따로 둔다", async () => {
    const out = (await startDraft(spec, ctx({ caller: "manager", client: { ...SHOP, paid: false } }))) as { draft: string };
    expect(m.addDraft).not.toHaveBeenCalled();
    expect(m.save.mock.calls).toEqual([
      [`clients/${SHOP.id}/agentDrafts/${out.draft}.jpg`, MARKED],
      [`clients/${SHOP.id}/agentDrafts/${out.draft}-original.jpg`, ORIGINAL],
    ]);
  });
});
