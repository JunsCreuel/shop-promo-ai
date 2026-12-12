import { describe, expect, it } from "vitest";
import { memoryStore } from "./memoryStore";
import { REFUSED_REPLY, runLoop, STOPPED_REPLY, toolSpec, WRAP_UP_NOTE } from "./loop";
import { fakeTools, msg, say, scripted, SHOP, use } from "./testKit";

const base = (model: ReturnType<typeof scripted>, log: string[] = [], extra: Partial<Parameters<typeof runLoop>[0]> = {}) => {
  const store = memoryStore();
  return { store, run: () => runLoop({ model, system: "규칙", messages: [{ role: "user", content: "안녕" }], tools: fakeTools(log), ctx: { client: SHOP, store, now: new Date(), caller: "owner" }, ...extra }) };
};

describe("runLoop", () => {
  it("도구를 부르고 결과를 돌려준 뒤 답으로 끝난다", async () => {
    const log: string[] = [];
    const model = scripted([use("get_shop_info", {}), say("봄날미용실 정보 확인했어요.")]);
    const r = await base(model, log).run();
    expect(r).toMatchObject({ reply: "봄날미용실 정보 확인했어요.", steps: 2, tools: ["get_shop_info"], stop: "done" });
    expect(log).toEqual(["get_shop_info"]);
    // 두 번째 요청: 모델 응답을 그대로 붙이고, 도구 결과는 user 메시지 하나로
    const second = model.calls[1].messages;
    expect(second.at(-2)?.role).toBe("assistant");
    expect(second.at(-1)).toEqual({ role: "user", content: [{ type: "tool_result", tool_use_id: "tu_get_shop_info", content: "가게: 봄날미용실" }] });
  });

  it("확인이 필요한 도구는 실행하지 않고 확인 카드만 만든다", async () => {
    const log: string[] = [];
    const model = scripted([use("propose_shop_change", { phone: "010-1111-2222" }), say("확인해 주시면 바꿀게요.")]);
    const { store, run } = base(model, log);
    const r = await run();
    expect(log).toEqual([]);
    expect(r.actions).toHaveLength(1);
    expect(r.actions[0]).toMatchObject({ tool: "propose_shop_change", status: "pending", summary: "전화번호를 010-1111-2222(으)로 바꿔요" });
    expect(store.actions.get(SHOP.id)).toHaveLength(1);
  });

  it("준비 중 도구는 카드를 만들지 않고 준비 중이라고 돌려준다", async () => {
    const log: string[] = [];
    const model = scripted([use("post_promo", {}), say("게시는 준비 중이에요.")]);
    const r = await base(model, log).run();
    expect(log).toEqual([]);
    expect(r.actions).toEqual([]);
    expect(JSON.stringify(model.calls[1].messages.at(-1))).toContain("준비 중");
  });

  it("입력이 틀리거나 · 없는 도구거나 · 도구가 실패하면 is_error 로 돌려준다", async () => {
    const model = scripted([
      msg([
        { type: "tool_use", id: "a", name: "propose_shop_change", input: { phone: 3 } },
        { type: "tool_use", id: "b", name: "nope", input: {} },
        { type: "tool_use", id: "c", name: "boom", input: {} },
      ]),
      say("지금은 안 돼요."),
    ]);
    const r = await base(model).run();
    expect(r.stop).toBe("done");
    const results = model.calls[1].messages.at(-1)?.content as { tool_use_id: string; is_error?: boolean }[];
    expect(results.map((x) => [x.tool_use_id, x.is_error])).toEqual([
      ["a", true],
      ["b", true],
      ["c", true],
    ]);
  });

  it("단계 상한에 걸리면 도구 없이 한 번 더 불러 지금까지 본 것으로 답한다", async () => {
    const model = scripted([use("get_shop_info", {}, "1"), use("get_shop_info", {}, "2"), say("확인한 정보로 답해요.")]);
    const r = await base(model, [], { limits: { maxSteps: 2, maxWon: 1000 } }).run();
    expect(r).toMatchObject({ stop: "max_steps", steps: 3, reply: "확인한 정보로 답해요." });
    const final = model.calls[2];
    expect(final.finalOnly).toBe(true);
    expect(JSON.stringify(final.messages.at(-1))).toContain(WRAP_UP_NOTE);
    expect((final.messages.at(-1)?.content as { type: string }[])[0].type).toBe("tool_result");
  });

  it("마무리 답도 도구를 부르면 정해 둔 말로 끝난다", async () => {
    const model = scripted([use("get_shop_info", {}, "1"), use("get_shop_info", {}, "2")]);
    const r = await base(model, [], { limits: { maxSteps: 1, maxWon: 1000 } }).run();
    expect(r).toMatchObject({ stop: "max_steps", steps: 2, reply: STOPPED_REPLY });
  });

  it("원가 상한에 걸리면 도구를 더 부르지 않고 받은 결과로 답한다", async () => {
    let won = 0;
    const model = scripted([use("get_shop_info", {}), say("가게 정보로 답해요.")]);
    const wrapped = Object.assign(async (req: Parameters<typeof model>[0]) => {
      won += 400;
      return model(req);
    }, { calls: model.calls });
    const r = await base(wrapped as typeof model, [], { spentWon: () => won }).run();
    expect(r).toMatchObject({ stop: "cost_cap", steps: 2, reply: "가게 정보로 답해요." });
    expect(model.calls[1].finalOnly).toBe(true);
  });

  it("도구를 부르기 전에 이미 상한이면 부르지 않고 멈춘다", async () => {
    const model = scripted([]);
    const r = await base(model, [], { spentWon: () => 999 }).run();
    expect(r).toMatchObject({ stop: "cost_cap", steps: 0, reply: STOPPED_REPLY });
  });

  it("거절이면 정해 둔 답으로 끝난다", async () => {
    const r = await base(scripted([msg([], "refusal")])).run();
    expect(r).toMatchObject({ stop: "refusal", reply: REFUSED_REPLY });
  });

  it("pause_turn 이면 그대로 붙여 다시 부른다", async () => {
    const model = scripted([msg([{ type: "text", text: "" }], "pause_turn"), say("이어서 답해요.")]);
    const r = await base(model).run();
    expect(r).toMatchObject({ stop: "done", steps: 2, reply: "이어서 답해요." });
  });

  it("도구 설명은 JSON 스키마이고 준비 중 표시가 붙는다", () => {
    const specs = fakeTools([]).map(toolSpec);
    expect(specs[1].input_schema).toMatchObject({ type: "object", properties: { phone: { type: "string" } } });
    expect(specs[2].description).toContain("준비 중");
    expect(specs[0].input_schema).not.toHaveProperty("$schema");
  });
});
