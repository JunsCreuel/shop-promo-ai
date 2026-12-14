import type { Client } from "@/lib/clients/clients";
import { DEFAULT_LIMITS, runLoop } from "./loop";
import { buildSystem, DAILY_ASK, DAILY_NONE } from "./prompt";
import { outputText, type AgentStore, type AgentTool, type BetaMessageParam, type LoopLimits, type ModelCall, type PendingAction, type RunLog, type Summarize, type ToolContext, type Turn } from "./types";

/**
 * 두뇌 하나 — 앱 대화 · 웹 · 매일 먼저 제안하기가 모두 이것을 부른다.
 * 필요한 것(모델 · 저장소 · 도구 · 원가 계량)은 밖에서 받는다: 진짜는 deps.ts, 시험은 가짜.
 */
export type BrainDeps = {
  model: ModelCall;
  store: AgentStore;
  tools: readonly AgentTool[];
  /** 가게 사실표 (system 에 붙음) */
  facts: (c: Client) => string;
  /** 이번 실행에서 쓴 원가 (원) */
  spentWon: () => number;
  limits?: LoopLimits;
  now?: () => Date;
  /** 오래된 대화 접기 (없으면 접지 않고 최근 말만 본다) */
  summarize?: Summarize;
  /** 부른 사람 (기본 owner). 관리자 시험이면 사장님 앱으로 보내지 않는다 */
  caller?: ToolContext["caller"];
};

const ctxOf = (deps: BrainDeps, client: Client, now: Date): ToolContext => ({ client, store: deps.store, now, caller: deps.caller ?? "owner" });

/** 다음 대화의 맥락으로 붙이는 지난 말 수 (글만. 그보다 오래된 말은 요약이 맡는다) */
export const CONTEXT_TURNS = 20;
/** 요약하지 않은 말이 CONTEXT_TURNS + FOLD_EVERY 를 넘으면 오래된 쪽을 요약에 접는다 (요약 부르기는 열 마디에 한 번꼴) */
export const FOLD_EVERY = 10;
/** 매일 먼저 제안하기에 쓰는 읽기 전용 도구 (사장님 없이 도는 실행이라 카드도 만들지 않는다) */
export const DAILY_TOOLS = ["get_shop_info", "list_drafts", "get_promo_calendar"];

export type BrainReply = { reply: string; actions: PendingAction[] };

/** 지난 말 → 모델 대화 (사장님 = user, 두뇌 = assistant, 같은 쪽이 이어지면 합친다, 첫 말은 user) */
export function turnsToMessages(turns: readonly Turn[], next: string): BetaMessageParam[] {
  const out: { role: "user" | "assistant"; text: string }[] = [];
  for (const t of [...turns, { role: "owner" as const, text: next, at: "" }]) {
    const role = t.role === "owner" ? "user" : "assistant";
    const text = t.proactive ? `(PROMO 가 먼저 보낸 알림) ${t.text}` : t.text;
    if (!text.trim()) continue;
    const prev = out[out.length - 1];
    if (prev && prev.role === role) prev.text += `\n${text}`;
    else out.push({ role, text });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out.map((m) => ({ role: m.role, content: m.text }));
}

async function run(deps: BrainDeps, client: Client, ask: string, trigger: RunLog["trigger"], tools: readonly AgentTool[]) {
  const now = deps.now?.() ?? new Date();
  const started = Date.now();
  const ctx = ctxOf(deps, client, now);
  const [turns, memo, summary] = await Promise.all([deps.store.recentTurns(client.id, CONTEXT_TURNS), deps.store.memo(client.id), deps.store.summary(client.id)]);
  let result;
  try {
    result = await runLoop({
      model: deps.model,
      system: buildSystem(deps.facts(client), memo, now, summary.text),
      messages: turnsToMessages(turns, ask),
      tools: tools.filter((t) => !t.when || t.when(ctx)),
      ctx,
      limits: deps.limits ?? DEFAULT_LIMITS,
      spentWon: deps.spentWon,
    });
  } catch (e) {
    await deps.store.addRun(client.id, { at: now.toISOString(), trigger, steps: 0, tools: [], stop: "error", won: Math.round(deps.spentWon()), ms: Date.now() - started });
    throw e;
  }
  await deps.store.addRun(client.id, { at: now.toISOString(), trigger, steps: result.steps, tools: result.tools, stop: result.stop, won: Math.round(deps.spentWon()), ms: Date.now() - started });
  return { ...result, now };
}

/** 사장님 말 하나에 답한다 (도구를 부르며 반복). 사장님 말 · 답 · 확인 카드는 가게 기록에 남는다 */
export async function askBrain(deps: BrainDeps, client: Client, text: string): Promise<BrainReply> {
  const r = await run(deps, client, text, "chat", deps.tools);
  await deps.store.addTurn(client.id, { role: "owner", text, at: r.now.toISOString() });
  await deps.store.addTurn(client.id, { role: "brain", text: r.reply, at: new Date().toISOString(), ...(r.actions.length ? { actions: r.actions.map((a) => a.id) } : {}) });
  await foldOld(deps, client.id).catch((e) => console.warn("[agent] 대화 요약 실패", e instanceof Error ? e.constructor.name : "error"));
  return { reply: r.reply, actions: r.actions };
}

/** 최근 CONTEXT_TURNS 마디보다 오래된 말을 요약에 접는다. 접었으면 true */
export async function foldOld(deps: BrainDeps, clientId: string): Promise<boolean> {
  if (!deps.summarize) return false;
  const prev = await deps.store.summary(clientId);
  const open = await deps.store.turnsAfter(clientId, prev.upTo, CONTEXT_TURNS + FOLD_EVERY * 3);
  if (open.length <= CONTEXT_TURNS + FOLD_EVERY) return false;
  const fold = open.slice(0, open.length - CONTEXT_TURNS);
  const text = (await deps.summarize(prev.text, fold)).trim();
  if (!text) return false;
  await deps.store.setSummary(clientId, { text, upTo: fold[fold.length - 1].at });
  return true;
}

/**
 * 확인 카드에 사장님이 답했다. 예 → 그 도구를 실행 (모델을 다시 부르지 않음), 아니오 → 하지 않음.
 * 이미 답한 카드 · 없는 카드는 null.
 */
export async function confirmAction(deps: BrainDeps, client: Client, actionId: string, ok: boolean): Promise<{ action: PendingAction; reply: string; proof?: string; draft?: string } | null> {
  const now = deps.now?.() ?? new Date();
  const a = await deps.store.takeAction(client.id, actionId, ok);
  if (!a) return null;
  let reply = "알겠어요. 하지 않을게요.";
  let attach: Pick<Turn, "proof" | "draft"> = {};
  let status: "done" | "failed" = "done";
  if (ok) {
    const t = deps.tools.find((x) => x.name === a.tool);
    const parsed = t?.input.safeParse(a.input);
    if (!t || t.stub || !parsed?.success) {
      status = "failed";
      reply = "이 일은 아직 처리할 수 없어요.";
    } else {
      try {
        const out = await t.run(parsed.data, ctxOf(deps, client, now));
        reply = outputText(out);
        if (typeof out !== "string") attach = { ...(out.proof ? { proof: out.proof } : {}), ...(out.draft ? { draft: out.draft } : {}) };
      } catch (e) {
        console.warn("[agent] 확인 실행 실패", a.tool, e instanceof Error ? e.constructor.name : "error");
        status = "failed";
        reply = "처리하지 못했어요. 다시 한 번 눌러 주세요.";
      }
    }
    await deps.store.finishAction(client.id, a.id, status, reply);
  }
  await deps.store.addTurn(client.id, { role: "brain", text: reply, at: new Date().toISOString(), ...attach });
  await deps.store.addRun(client.id, { at: now.toISOString(), trigger: "confirm", steps: 0, tools: [a.tool], stop: status === "done" ? "done" : "error", won: 0, ms: 0 });
  return { action: { ...a, status: ok ? status : "no", result: ok ? reply : "" }, reply, ...(attach.proof ? { proof: attach.proof } : {}), ...(attach.draft ? { draft: attach.draft } : {}) };
}

/** 매일 한 번: 먼저 알릴 것이 있는지 묻는다. 있으면 가게 대화에 남기고 그 말을 돌려준다 (알림 보내기는 아직 연결 안 함) */
/** 한국 날짜 열쇠 "2026-12-11" */
const koDay = (d: Date) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

/**
 * 오늘 먼저 말을 걸지 말아야 하는 까닭 (없으면 null). 두뇌를 부르기 전에 걸러 원가와 귀찮음을 줄인다.
 * - 오늘(한국 날짜) 이미 먼저 알렸다
 * - 먼저 보낸 알림 두 개에 사장님 답이 한 번도 없었다 (사장님이 말을 걸면 다시 시작)
 */
export function dailySkip(turns: readonly Turn[], now: Date): "today" | "unanswered" | null {
  const proactive = turns.filter((t) => t.proactive);
  if (proactive.some((t) => koDay(new Date(t.at)) === koDay(now))) return "today";
  let unanswered = 0;
  for (let i = turns.length - 1; i >= 0; i--) {
    if (turns[i].role === "owner") break;
    if (turns[i].proactive) unanswered += 1;
  }
  return unanswered >= 2 ? "unanswered" : null;
}

export async function dailyCheck(deps: BrainDeps, client: Client): Promise<string | null> {
  const now = deps.now?.() ?? new Date();
  const recent = await deps.store.recentTurns(client.id, CONTEXT_TURNS);
  if (dailySkip(recent, now)) return null;
  const tools = deps.tools.filter((t) => DAILY_TOOLS.includes(t.name));
  const r = await run(deps, client, DAILY_ASK, "daily", tools);
  const text = r.reply.trim();
  if (r.stop !== "done" || !text || text === DAILY_NONE || text.startsWith(DAILY_NONE)) return null;
  await deps.store.addTurn(client.id, { role: "brain", text, at: now.toISOString(), proactive: true });
  return text;
}
