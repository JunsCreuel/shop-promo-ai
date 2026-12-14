import { z } from "zod";
import type { Client } from "@/lib/clients/clients";
import type { AgentTool, BetaMessage, ModelCall } from "./types";

/** 시험용 재료 (가짜 모델 · 가짜 가게 · 가짜 도구). 서버 코드에서는 쓰지 않는다 */

export const SHOP: Client = {
  id: "shop_test_1",
  name: "봄날미용실",
  industry: "hair",
  area: "성수동",
  phone: "02-000-0000",
  address: "",
  menu: "커트 20000",
  colors: "",
  tone: "",
  note: "",
  ownerUid: "owner1",
  invite: "",
  inviteReuse: false,
  source: "app",
  paid: true,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

type Block = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown };

export function msg(content: Block[], stop: string = content.some((b) => b.type === "tool_use") ? "tool_use" : "end_turn", inputTokens = 0): BetaMessage {
  return {
    id: "m",
    type: "message",
    role: "assistant",
    model: "fake",
    content: content.map((b) => (b.type === "text" ? { ...b, citations: null } : b)),
    stop_reason: stop,
    stop_sequence: null,
    usage: { input_tokens: inputTokens, output_tokens: 0 },
  } as unknown as BetaMessage;
}
export const say = (text: string) => msg([{ type: "text", text }]);
export const use = (name: string, input: unknown, id = `tu_${name}`) => msg([{ type: "tool_use", id, name, input }]);

/** 정해 둔 응답을 차례로 돌려주는 모델. 받은 요청은 calls 에 남는다 */
export function scripted(replies: BetaMessage[]): ModelCall & { calls: Parameters<ModelCall>[0][] } {
  const calls: Parameters<ModelCall>[0][] = [];
  const fn = (async (req) => {
    calls.push(structuredClone(req));
    const next = replies.shift();
    if (!next) throw new Error("모델 응답을 더 준비하지 않았음");
    return next;
  }) as ModelCall & { calls: Parameters<ModelCall>[0][] };
  fn.calls = calls;
  return fn;
}

export function fakeTools(log: string[]): AgentTool[] {
  const t = <S extends z.ZodType>(x: AgentTool<S>) => x as unknown as AgentTool;
  return [
    t({ name: "get_shop_info", description: "가게 정보", input: z.object({}), run: async (_i, ctx) => (log.push("get_shop_info"), `가게: ${ctx.client.name}`) }),
    t({
      name: "propose_shop_change",
      description: "가게 정보 바꾸기",
      input: z.object({ phone: z.string() }),
      confirm: true,
      summary: (i) => `전화번호를 ${i.phone}(으)로 바꿔요`,
      run: async (i) => (log.push(`changed:${i.phone}`), "바꿨어요."),
    }),
    t({ name: "post_promo", description: "게시", input: z.object({}), confirm: true, stub: true, run: async () => (log.push("posted"), "게시함") }),
    t({ name: "boom", description: "늘 실패", input: z.object({}), run: async () => { throw new Error("x"); } }),
  ];
}
