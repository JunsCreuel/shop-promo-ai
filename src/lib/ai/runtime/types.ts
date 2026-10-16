import type { PromptId, TriggeredBy } from "@/lib/types";
import type { PromptConfig } from "../prompts";
import type { UsageLike } from "./cost";

/**
 * 호출 실행(runtime) 공용 타입. 실제 호출(live.ts)과 가짜 호출(mock/)이 같은 모양을 돌려준다.
 */

export type RawFailureReason = "api_error" | "max_tokens" | "refusal" | "no_text" | "invalid_json" | "schema_mismatch";

export type RawRunResult =
  | { ok: true; data: unknown }
  | { ok: false; reason: RawFailureReason; /** refusal 일 때 stop_details.category */ stopCategory?: string | null };

/** 호출마다 aiUsage 에 남길 실행 정보 */
export interface RunMeta {
  /** owner·manager = 사람이 누름, system = 서버의 자동 재생성·자동 검사·재시도 */
  triggeredBy: TriggeredBy;
  repairRound: number;
  /** 같은 요청 안의 원래 호출 순번 (자동 재생성·재시도면) */
  retryOfLocal: number | null;
}

export interface CallMeta extends RunMeta {
  maxTokens: number;
  stream: boolean;
  latencyMs: number;
}

/** 응답에서 aiUsage 에 필요한 부분 (SDK BetaMessage 와 같은 이름) */
export interface ResponseLike {
  model: string;
  stop_reason: string | null;
  stop_details?: { category?: string | null } | null;
  usage: UsageLike;
}

export interface UsageRecorder {
  recordUsage(id: PromptId, cfg: PromptConfig, res: ResponseLike, meta: CallMeta, requestId: string | null): void;
  recordError(
    id: PromptId,
    cfg: PromptConfig,
    err: unknown,
    meta: CallMeta,
    info: { errorType: string; httpStatus: number | null; requestId: string | null },
  ): void;
}
