import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { newClaudeClient } from "../claudeClient";
import type { BetaMessage, MessageCreateParamsNonStreaming } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { PromptId } from "@/lib/types";
import { AI_FALLBACK_BETA, AI_MODEL } from "../types";
import { P0_COMMON, PROMPTS, type PromptConfig } from "../prompts";
import type { RawRunResult, RunMeta, UsageRecorder } from "./types";
import { extractResponseText, parseResponse } from "./response";

/**
 * 실제 Claude API 호출 (engine-prompts.md "호출 코드 뼈대" 그대로).
 *
 * - 서버에서만 만든다. 인증은 lib/ai/claudeClient.ts (페더레이션 또는 ANTHROPIC_API_KEY). 키·요청 본문을 로그에 남기지 않는다.
 * - SDK 가 408·409·429·5xx·연결 오류를 2회까지 다시 시도한다 (maxRetries: 2), 시간 제한 120초.
 * - system = [P0(cache_control), 작업 지시(cache_control)], user = [가게 데이터 태그(cache_control), 나머지]
 * - output_config: { effort, format: json_schema }. thinking 파라미터는 보내지 않는다 (claude-opus-5-5 는 끌 수 없음).
 * - 거절 대비 서버 측 fallback: betas ["server-side-fallback-2026-07-01"], fallbacks "default"
 * - max_tokens 가 16000 을 넘으면 스트리밍 + finalMessage() (HTTP 시간 제한 때문)
 */

let client: Anthropic | null = null;

/** 클라이언트는 처음 쓸 때 한 번만 만든다 */
function getClient(): Anthropic {
  if (!client) client = newClaudeClient({ timeout: 120_000 });
  return client;
}

/** 단위 테스트에서 가짜 클라이언트를 넣는다 (실제 API 를 부르지 않게) */
export function setAnthropicClientForTests(fake: unknown): void {
  client = fake as Anthropic;
}

/** 스트리밍 호출의 시간 제한 (요청 옵션으로 늘림) */
const STREAM_TIMEOUT_MS = 600_000;

export function buildRequestBody(cfg: PromptConfig, dataTag: string, rest: string, maxTokens: number): MessageCreateParamsNonStreaming {
  const systemCache = cfg.systemCacheTtl === "1h" ? ({ type: "ephemeral", ttl: "1h" } as const) : ({ type: "ephemeral" } as const);
  return {
    model: AI_MODEL,
    max_tokens: maxTokens,
    betas: [AI_FALLBACK_BETA],
    fallbacks: "default", // 거절되면 서버가 거절 분류에 맞는 모델로 다시 실행
    system: [
      { type: "text", text: P0_COMMON, cache_control: systemCache },
      { type: "text", text: cfg.task, cache_control: systemCache },
    ],
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: dataTag, cache_control: { type: "ephemeral" } }, // <shop_data>...</shop_data>
          { type: "text", text: rest }, // <params> 이후 나머지와 마지막 요청 한 줄
        ],
      },
    ],
    output_config: {
      effort: cfg.effort,
      format: { type: "json_schema", schema: cfg.schema },
    },
  };
}

/** 오류 종류 (문서의 errorType 그대로) */
export function errorType(err: unknown): string {
  if (err instanceof Anthropic.APIConnectionTimeoutError) return "timeout";
  if (err instanceof Anthropic.APIConnectionError) return "connection"; // APIError 의 하위 클래스라 먼저 본다
  if (err instanceof Anthropic.RateLimitError) return "rate_limit";
  if (err instanceof Anthropic.BadRequestError) return "bad_request"; // 스키마 오류 등, 다시 시도하지 않음
  if (err instanceof Anthropic.InternalServerError) return "server";
  if (err instanceof Anthropic.APIError) return `http_${err.status}`;
  return "unknown";
}

export function errorStatus(err: unknown): number | null {
  return err instanceof Anthropic.APIError && typeof err.status === "number" ? err.status : null;
}

export function errorRequestId(err: unknown): string | null {
  return err instanceof Anthropic.APIError ? (err.requestID ?? null) : null;
}

export interface RunOpts {
  maxTokens?: number;
  stream?: boolean;
  meta: RunMeta;
  recorder: UsageRecorder;
}

/**
 * 프롬프트 하나를 부른다. 모든 호출(오류 포함)은 recorder 로 aiUsage 기록에 남긴다.
 * dataTag = user 블록 1 (가게 데이터 태그), rest = user 블록 2
 */
export async function runPrompt(id: PromptId, dataTag: string, rest: string, opts: RunOpts): Promise<RawRunResult> {
  const cfg = PROMPTS[id];
  const maxTokens = opts.maxTokens ?? cfg.maxTokens; // 기본 16000, P7 64000
  const stream = opts.stream ?? (cfg.stream || maxTokens > 16000);
  const body = buildRequestBody(cfg, dataTag, rest, maxTokens);
  const meta = { ...opts.meta, maxTokens, stream };
  const started = Date.now();
  let res: BetaMessage;
  let requestId: string | null = null;
  try {
    if (stream) {
      const s = getClient().beta.messages.stream(body, { timeout: STREAM_TIMEOUT_MS });
      res = await s.finalMessage();
      requestId = s.request_id ?? null;
    } else {
      const created = await getClient().beta.messages.create(body);
      res = created;
      requestId = (created as BetaMessage & { _request_id?: string | null })._request_id ?? null;
    }
  } catch (err) {
    // 토큰 0, errorType, httpStatus (키·본문은 남기지 않는다)
    opts.recorder.recordError(id, cfg, err, { ...meta, latencyMs: Date.now() - started }, {
      errorType: errorType(err),
      httpStatus: errorStatus(err),
      requestId: errorRequestId(err),
    });
    return { ok: false, reason: "api_error" };
  }
  opts.recorder.recordUsage(id, cfg, res, { ...meta, latencyMs: Date.now() - started }, requestId);

  if (res.stop_reason !== "end_turn") {
    if (res.stop_reason === "refusal") return { ok: false, reason: "refusal", stopCategory: res.stop_details?.category ?? null };
    if (res.stop_reason === "max_tokens" || res.stop_reason === "model_context_window_exceeded") return { ok: false, reason: "max_tokens" };
    return { ok: false, reason: "api_error" };
  }
  return parseResponse(cfg, extractResponseText(res.content));
}
