import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStore } from "./memoryStore";
import { fakeTools, say, scripted, SHOP, use } from "./testKit";
import type { BrainDeps } from "./brain";

type Row = { id: string; who: string; text: string; proof?: string; draft?: string; actions?: { id: string; title: string; state: string }[] };
const rows: Row[] = [];
const pushes: string[] = [];
let deps: BrainDeps;

vi.mock("@/lib/admin/usage", () => ({ recordCost: vi.fn(async () => undefined) }));
vi.mock("@/lib/app/push", () => ({ notifyShop: vi.fn(async (_id: string, text: string) => { pushes.push(text); }) }));
vi.mock("./deps", () => ({ liveDeps: () => deps }));
vi.mock("@/lib/clients/store", () => ({
  logWork: vi.fn(async () => undefined),
  listProofs: vi.fn(async () => [{ id: "proof_1", title: "겨울 커트", status: "sent", note: "", at: "", decidedAt: "" }]),
  addMessage: vi.fn(async (_id: string, who: string, text: string, _ask = false, extra: { proof?: string; draft?: string; actions?: { id: string; title: string }[] } = {}) => {
    const row: Row = { id: `m${rows.length + 1}`, who, text, ...(extra.proof ? { proof: extra.proof } : {}), ...(extra.draft ? { draft: extra.draft } : {}), ...(extra.actions ? { actions: extra.actions.map((a) => ({ ...a, state: "pending" })) } : {}) };
    rows.push(row);
    return row;
  }),
  markAgentCard: vi.fn(async (_id: string, messageId: string, actionId: string, state: string) => {
    const row = rows.find((r) => r.id === messageId);
    const card = row?.actions?.find((a) => a.id === actionId);
    if (!row || !card || card.state !== "pending") return null;
    card.state = state;
    return row;
  }),
}));

const { agentConfirm, agentReply, aboutProof } = await import("./appTalk");
const OWNER = { uid: "u1", role: "client" } as never;

beforeEach(() => {
  rows.length = 0;
  pushes.length = 0;
});

describe("앱 대화 ↔ 두뇌", () => {
  it("두뇌 답을 앱 대화에 남기고 확인이 필요한 일은 카드로 붙인다", async () => {
    deps = { model: scripted([use("propose_shop_change", { phone: "010-1" }), say("확인해 주시면 바꿀게요.")]), store: memoryStore(), tools: fakeTools([]), facts: () => "", spentWon: () => 0 };
    const reply = await agentReply(OWNER, SHOP, "전화번호 010-1 로 바꿔줘");
    expect(reply).toMatchObject({ who: "promo", text: "확인해 주시면 바꿀게요.", actions: [{ state: "pending" }] });
  });

  it("카드에 좋아요를 누르면 한 번만 하고, 결과를 앱 대화에 남긴다", async () => {
    const log: string[] = [];
    deps = { model: scripted([use("propose_shop_change", { phone: "010-1" }), say("확인해 주세요.")]), store: memoryStore(), tools: fakeTools(log), facts: () => "", spentWon: () => 0 };
    const reply = await agentReply(OWNER, SHOP, "번호 바꿔");
    const card = reply.actions![0];
    const out = await agentConfirm(OWNER, SHOP, card.id, true, reply.id);
    expect(out?.messages.map((m) => m.text)).toEqual(["확인해 주세요.", "바꿨어요."]);
    expect(out?.messages[0].actions?.[0].state).toBe("done");
    expect(log).toEqual(["changed:010-1"]);
    expect(await agentConfirm(OWNER, SHOP, card.id, true, reply.id)).toBeNull();
  });

  it("시안이 나오면 시안 카드로 남기고 알림을 보낸다", async () => {
    deps = { model: scripted([use("make_draft_now", {}), say("만들까요?")]), store: memoryStore(), tools: fakeTools([]), facts: () => "", spentWon: () => 0 };
    const { z } = await import("zod");
    deps.tools = [...deps.tools, { name: "make_draft_now", description: "시안", input: z.object({}), confirm: true, run: async () => ({ text: "겨울 커트 시안이 준비됐어요.", proof: "proof_1" }) }];
    const reply = await agentReply(OWNER, SHOP, "시안 만들어줘");
    const out = await agentConfirm(OWNER, SHOP, reply.actions![0].id, true, reply.id);
    expect(out?.messages[1]).toMatchObject({ text: "겨울 커트 시안이 준비됐어요.", proof: "proof_1" });
    expect(out?.proofs.map((p) => p.id)).toEqual(["proof_1"]);
    expect(pushes).toEqual(["겨울 커트 시안이 준비됐어요."]);
  });

  it("관리자 시험 시안은 그림만 답에 붙이고 사장님 시안 · 알림으로는 보내지 않는다", async () => {
    deps = { model: scripted([use("make_draft_now", {}), say("만들까요?")]), store: memoryStore(), tools: fakeTools([]), facts: () => "", spentWon: () => 0, caller: "manager" };
    const { z } = await import("zod");
    deps.tools = [...deps.tools, { name: "make_draft_now", description: "시안", input: z.object({}), confirm: true, run: async () => ({ text: "시안이 준비됐어요. (관리자 시험)", draft: "dabc123" }) }];
    const MANAGER = { uid: "m1", role: "manager" } as never;
    const reply = await agentReply(MANAGER, SHOP, "시안 만들어줘");
    const out = await agentConfirm(MANAGER, SHOP, reply.actions![0].id, true, reply.id);
    expect(out?.messages[1]).toMatchObject({ text: "시안이 준비됐어요. (관리자 시험)", draft: "dabc123" });
    expect(out?.messages[1].proof).toBeUndefined();
    expect(out?.proofs).toEqual([]);
    expect(pushes).toEqual([]);
  });

  it("두뇌가 실패하면 사과 답을 남긴다", async () => {
    deps = { model: async () => { throw new Error("down"); }, store: memoryStore(), tools: fakeTools([]), facts: () => "", spentWon: () => 0 };
    expect((await agentReply(OWNER, SHOP, "안녕")).text).toContain("다시 말씀해 주세요");
  });

  it("시안을 두고 한 말이면 시안 제목을 붙인다", () => {
    expect(aboutProof("글씨 키워줘", "겨울 커트")).toBe('(사장님이 "겨울 커트" 시안을 두고 한 말) 글씨 키워줘');
    expect(aboutProof("안녕", "")).toBe("안녕");
  });
});
