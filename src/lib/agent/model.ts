import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { newClaudeClient } from "@/lib/ai/claudeClient";
import { meterClaude } from "@/lib/auto/costMeter";
import type { BetaMessage, ModelCall } from "./types";

/**
 * 두뇌가 쓰는 모델. 도구를 고르고 여러 단계를 이어 가는 일이라 가장 새 Opus 를 쓴다
 * (지금 앱 대화의 Haiku 보다 한 번에 비싸다 — 원가는 costMeter 로 재고, 한 번 실행 상한은 loop.ts DEFAULT_LIMITS).
 * 안전 분류기가 거절하면 서버가 다른 모델로 이어 가게 fallbacks "default" 를 켠다.
 */
export const AGENT_MODEL = "claude-opus-5-5";
const EFFORT = "medium" as const;
const MAX_TOKENS = 16000;

let claude: Anthropic | null = null;
const api = () => (claude ??= newClaudeClient({ timeout: 90_000 }));

export const claudeModel: ModelCall = async ({ system, messages, tools }) => {
  const res = await api().beta.messages.create({
    model: AGENT_MODEL,
    max_tokens: MAX_TOKENS,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // 규칙 · 도구 · 지난 단계가 같은 앞부분이라 반복 안에서 캐시를 다시 쓴다
    cache_control: { type: "ephemeral" },
    output_config: { effort: EFFORT },
    system,
    tools,
    messages,
  });
  meterClaude(res.model || AGENT_MODEL, res.usage);
  return res;
};

/** AI 키가 없을 때 (로컬 · 시험): 도구를 부르지 않고 받은 말을 짧게 되돌려 흐름만 보여 준다 */
export const mockModel: ModelCall = async ({ messages }) => {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const said = typeof lastUser?.content === "string" ? lastUser.content : "";
  return {
    id: "mock",
    type: "message",
    role: "assistant",
    model: "mock",
    content: [{ type: "text", text: `(연습 모드) "${said.slice(0, 40)}" 말씀 받았어요.`, citations: null }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 0, output_tokens: 0 },
  } as unknown as BetaMessage;
};
