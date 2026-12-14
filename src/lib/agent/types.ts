import type Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import type { Client } from "@/lib/clients/clients";

/**
 * 새 에이전트 두뇌의 약속 (서버 전용 코드와 시험이 함께 쓰는 모양만).
 * 두뇌 = 모델이 도구를 부르고 결과를 보고 다시 고르는 반복 (loop.ts).
 * 앱 대화 · 웹 · 매일 먼저 제안하기가 모두 같은 두뇌(brain.ts)를 부른다.
 */

export type BetaMessage = Anthropic.Beta.Messages.BetaMessage;
export type BetaMessageParam = Anthropic.Beta.Messages.BetaMessageParam;
export type BetaTool = Anthropic.Beta.Messages.BetaTool;

/** 지난 요약 + 새로 접을 말 → 새 요약 (진짜 = model.ts claudeSummarize, 시험 = 가짜) */
export type Summarize = (prev: string, turns: readonly Turn[]) => Promise<string>;

/** 모델 부르기 한 번 (진짜 = model.ts, 시험 = 가짜 함수) */
/** finalOnly: 도구를 더 부르지 않고 지금까지 본 것으로 답만 쓰게 한다 (상한에 걸렸을 때 마무리) */
export type ModelCall = (req: { system: string; messages: BetaMessageParam[]; tools: BetaTool[]; finalOnly?: boolean }) => Promise<BetaMessage>;

/** 사장님 확인을 기다리는 일 (돈이 들거나 · 게시하거나 · 가게 정보를 바꾸거나 · 되돌릴 수 없는 일) */
export type PendingAction = {
  id: string;
  tool: string;
  input: unknown;
  /** 확인 카드에 보일 한두 줄 */
  summary: string;
  status: "pending" | "done" | "no" | "failed";
  at: string;
  decidedAt: string;
  /** 실행 결과 한 줄 (확인 뒤) */
  result: string;
};

export type Turn = {
  role: "owner" | "brain";
  text: string;
  at: string;
  proactive?: boolean;
  actions?: string[];
  /** 사장님 앱으로 보낸 시안 (proofs 의 id) */
  proof?: string;
  /** 관리자 시험으로 만든 시안 그림 (저장소 clients/{id}/agentDrafts/{draft}.jpg, 사장님 앱에는 보내지 않음) */
  draft?: string;
};

/** 실행 기록 한 건 (관리자 확인용, 손님 화면에는 나가지 않음) */
export type RunLog = {
  at: string;
  trigger: "chat" | "daily" | "confirm";
  steps: number;
  tools: string[];
  stop: StopKind;
  won: number;
  ms: number;
};

export type StopKind = "done" | "max_steps" | "cost_cap" | "refusal" | "max_tokens" | "error";

/** 가게마다 남기는 것 (Firestore = store.ts, 시험 · 로컬 = memoryStore.ts) */
export interface AgentStore {
  recentTurns(clientId: string, limit: number): Promise<Turn[]>;
  addTurn(clientId: string, turn: Turn): Promise<void>;
  /** at 보다 뒤의 말 (오래된 것부터, 최대 limit) — 요약에 접을 말을 고를 때 */
  turnsAfter(clientId: string, at: string, limit: number): Promise<Turn[]>;
  /** 지난 대화 요약 (upTo = 요약에 접은 마지막 말의 at, 없으면 "") */
  summary(clientId: string): Promise<{ text: string; upTo: string }>;
  setSummary(clientId: string, s: { text: string; upTo: string }): Promise<void>;
  memo(clientId: string): Promise<string[]>;
  setMemo(clientId: string, notes: string[]): Promise<void>;
  addAction(clientId: string, a: Omit<PendingAction, "id" | "status" | "decidedAt" | "result" | "at">): Promise<PendingAction>;
  /** 기다리는 일을 한 번만 꺼낸다 (pending → 이미 답했으면 null) */
  takeAction(clientId: string, actionId: string, ok: boolean): Promise<PendingAction | null>;
  finishAction(clientId: string, actionId: string, status: "done" | "failed", result: string): Promise<void>;
  addRun(clientId: string, log: RunLog): Promise<void>;
}

/** 도구가 받는 것 */
export type ToolContext = {
  client: Client;
  store: AgentStore;
  now: Date;
  /** 부른 사람. 관리자 시험("manager")이면 사장님 앱으로 보내거나 알림을 보내지 않는다 */
  caller: "owner" | "manager";
};

/**
 * 도구 하나.
 * - confirm 이 참이면 두뇌가 불러도 바로 하지 않고 확인 카드(PendingAction)만 만든다. 사장님이 누르면 brain.confirmAction 이 run 한다.
 * - stub 이 참이면 아직 엔진과 이어지지 않은 자리 (부르면 준비 중이라고 돌려줌).
 */
export type AgentTool<S extends z.ZodType = z.ZodType> = {
  name: string;
  description: string;
  input: S;
  confirm?: boolean | ((input: z.infer<S>) => boolean);
  summary?: (input: z.infer<S>) => string;
  stub?: boolean;
  /** 이 가게에서 쓸 수 있는 도구인지 (없으면 늘 씀). 거짓이면 두뇌에게 보이지 않는다 */
  when?: (ctx: ToolContext) => boolean;
  run: (input: z.infer<S>, ctx: ToolContext) => Promise<ToolOutput>;
};

/** 도구 결과: 글 한 줄, 또는 글 + 대화 기록에 붙일 시안 (시안 바로 만들기) */
export type ToolOutput = string | { text: string; proof?: string; draft?: string };
export const outputText = (o: ToolOutput): string => (typeof o === "string" ? o : o.text);

export type LoopLimits = {
  /** 모델 부르기 최대 횟수 */
  maxSteps: number;
  /** 한 번 실행 원가 상한 (원) — 넘으면 거기서 멈춘다 */
  maxWon: number;
};

export type LoopResult = {
  reply: string;
  steps: number;
  tools: string[];
  actions: PendingAction[];
  stop: StopKind;
};
