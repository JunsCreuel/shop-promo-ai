import { z } from "zod";
import { outputText, type AgentTool, type BetaMessage, type BetaMessageParam, type BetaTool, type LoopLimits, type LoopResult, type ModelCall, type PendingAction, type StopKind, type ToolContext } from "./types";

/**
 * 두뇌의 반복: 모델에게 묻고 → 모델이 고른 도구를 실행하고 → 결과를 돌려주고 → 모델이 다 됐다고 할 때까지.
 * 사장님 확인이 필요한 도구는 실행하지 않고 확인 카드만 만든다 (실행은 사장님이 누른 뒤 brain.confirmAction).
 * 단계 수 · 원가에 상한이 있다. 모델 응답(생각 블록 포함)은 고치지 않고 그대로 다음 요청에 붙인다.
 */

export const DEFAULT_LIMITS: LoopLimits = { maxSteps: 8, maxWon: 300 };

/** 상한에 걸려 모델이 끝맺지 못했을 때 사장님께 보일 말 (담당자 약속은 하지 않는다) */
export const STOPPED_REPLY = "여기까지 확인했어요. 이어서 할 일을 한 번 더 말씀해 주세요.";
export const WRAP_UP_NOTE = "(시스템: 이번 답에서는 도구를 더 부를 수 없다. 지금까지 확인한 결과로 사장님께 답하고, 남은 일은 다음에 이어서 하겠다고 말한다.)";
export const REFUSED_REPLY = "그 부탁은 제가 도와드리기 어려워요. 다른 홍보 일이라면 말씀해 주세요.";

/** zod 입력 모양 → 모델에게 보일 도구 설명 */
export function toolSpec(t: AgentTool): BetaTool {
  const schema = z.toJSONSchema(t.input, { io: "input" }) as Record<string, unknown>;
  delete schema.$schema;
  return { name: t.name, description: t.stub ? `${t.description}\n(아직 준비 중인 기능: 부르면 준비 중이라는 답만 온다.)` : t.description, input_schema: schema as BetaTool["input_schema"] };
}

export function needsConfirm(t: AgentTool, input: unknown): boolean {
  return typeof t.confirm === "function" ? t.confirm(input) : Boolean(t.confirm);
}

const textOf = (m: BetaMessage) =>
  m.content
    .flatMap((b) => (b.type === "text" ? [b.text] : []))
    .join("")
    .trim();

export type LoopInput = {
  model: ModelCall;
  system: string;
  messages: BetaMessageParam[];
  tools: readonly AgentTool[];
  ctx: ToolContext;
  limits?: LoopLimits;
  /** 지금까지 쓴 원가 (원) — costMeter 계량기에서 읽는다 */
  spentWon?: () => number;
};

export async function runLoop(input: LoopInput): Promise<LoopResult> {
  const limits = input.limits ?? DEFAULT_LIMITS;
  const spent = input.spentWon ?? (() => 0);
  const byName = new Map(input.tools.map((t) => [t.name, t]));
  const specs = input.tools.map(toolSpec);
  const messages = [...input.messages];
  const called: string[] = [];
  const actions: PendingAction[] = [];
  let steps = 0;
  let last: BetaMessage | null = null;

  const end = (stop: StopKind, fallback = STOPPED_REPLY): LoopResult => ({ reply: (last && textOf(last)) || fallback, steps, tools: called, actions, stop });

  // 상한에 걸렸는데 도구 결과를 받아 둔 상태면, 도구 없이 한 번 더 불러 지금까지 본 것으로 답을 쓰게 한다
  // (그냥 멈추면 사장님은 "여기까지 확인했어요"만 받고 조사 · 확인 결과는 사라진다)
  const wrapUp = async (stop: StopKind): Promise<LoopResult> => {
    const tail = messages.at(-1);
    if (!called.length || tail?.role !== "user" || !Array.isArray(tail.content)) return end(stop);
    messages[messages.length - 1] = { role: "user", content: [...tail.content, { type: "text", text: WRAP_UP_NOTE }] };
    steps += 1;
    last = await input.model({ system: input.system, messages, tools: specs, finalOnly: true });
    if (last.stop_reason === "refusal") return { reply: REFUSED_REPLY, steps, tools: called, actions, stop: "refusal" };
    return end(stop);
  };

  while (true) {
    if (steps >= limits.maxSteps) return wrapUp("max_steps");
    if (spent() >= limits.maxWon) return wrapUp("cost_cap");
    steps += 1;
    last = await input.model({ system: input.system, messages, tools: specs });

    if (last.stop_reason === "refusal") return { reply: REFUSED_REPLY, steps, tools: called, actions, stop: "refusal" };
    if (last.stop_reason === "max_tokens") {
      console.warn("[agent] max_tokens");
      return end("max_tokens");
    }
    messages.push({ role: "assistant", content: last.content });
    // 서버 도구가 길어져 멈춘 경우: 그대로 붙여 다시 보내면 이어서 한다
    if (last.stop_reason === "pause_turn") continue;

    const uses = last.content.filter((b) => b.type === "tool_use");
    if (last.stop_reason !== "tool_use" || !uses.length) return end("done");

    const results = [];
    for (const u of uses) {
      called.push(u.name);
      const out = await runOne(byName.get(u.name), u.input, input.ctx, actions);
      results.push({ type: "tool_result" as const, tool_use_id: u.id, content: out.text, ...(out.error ? { is_error: true } : {}) });
    }
    // 여러 도구 결과는 한 번에 돌려준다
    messages.push({ role: "user", content: results });
  }
}

async function runOne(tool: AgentTool | undefined, raw: unknown, ctx: ToolContext, actions: PendingAction[]): Promise<{ text: string; error?: boolean }> {
  if (!tool) return { text: "없는 도구예요.", error: true };
  const parsed = tool.input.safeParse(raw);
  if (!parsed.success) return { text: `입력이 맞지 않아요: ${parsed.error.issues.map((i) => `${i.path.join(".") || "(전체)"} ${i.message}`).join("; ").slice(0, 300)}`, error: true };
  if (tool.stub) return { text: "아직 준비 중인 기능이에요. 사장님께 준비 중이라고 말하고, 대신 할 수 있는 일을 제안하세요." };
  if (needsConfirm(tool, parsed.data)) {
    const summary = (tool.summary?.(parsed.data) ?? tool.name).slice(0, 300);
    const a = await ctx.store.addAction(ctx.client.id, { tool: tool.name, input: parsed.data, summary });
    actions.push(a);
    return { text: `사장님 확인 카드를 보냈어요: "${summary}". 사장님이 카드에서 누르기 전에는 실행되지 않았어요. 실행했다고 말하지 말고, 확인해 달라고만 하세요.` };
  }
  try {
    return { text: outputText(await tool.run(parsed.data, ctx)).slice(0, 4000) };
  } catch (e) {
    console.warn("[agent] 도구 실패", tool.name, e instanceof Error ? e.constructor.name : "error");
    return { text: "이 도구가 지금 실패했어요. 다시 부르지 말고, 사장님께 지금은 이 일이 안 된다고 그대로 말하세요.", error: true };
  }
}
