import { z } from "zod";
import { isoDateTimeSchema, planIdSchema, triggeredBySchema } from "./common";
import { effortSchema, promptIdSchema } from "./prompt";

/**
 * aiUsage/{id} — AI 호출 한 번 (API 오류로 끝난 호출도 남긴다, 토큰은 0).
 * 필드는 engine-prompts.md "aiUsage 기록" 목록 그대로다.
 * 생성 횟수는 countedToQuota 가 true 인 문서를 한국 시간 월 단위로 센다.
 */
export const aiUsageSchema = z.object({
  id: z.string().min(1),

  shopId: z.string().min(1),
  plan: planIdSchema,
  triggeredBy: triggeredBySchema,

  promptId: promptIdSchema,
  /** 예: "P0.v1+P1.v1" */
  promptVersion: z.string(),
  schemaVersion: z.string(),
  /** 요청한 모델 (mock 모드면 "mock") */
  model: z.string(),
  /** 실제로 답한 모델 (res.model). 오류면 null */
  servedModel: z.string().nullable(),
  /** usage.iterations 에 type 이 fallback_message 인 항목이 있었는지 */
  fallbackUsed: z.boolean(),
  effort: effortSchema,
  maxTokens: z.number().int(),
  streamed: z.boolean(),

  // 응답 usage 값 그대로 (outputTokens 에는 생각 토큰 포함, inputTokens 에는 캐시 토큰이 들어 있지 않음)
  inputTokens: z.number().int(),
  outputTokens: z.number().int(),
  cacheReadInputTokens: z.number().int(),
  cacheCreationInputTokens: z.number().int(),

  /** res.stop_reason (오류면 null) */
  stopReason: z.string().nullable(),
  /** refusal 일 때만 res.stop_details?.category */
  stopDetailsCategory: z.string().nullable(),
  /** 예: "timeout", "rate_limit", "http_500" (성공이면 null) */
  errorType: z.string().nullable(),
  httpStatus: z.number().int().nullable(),
  /** 응답의 요청 id */
  requestId: z.string().nullable(),

  /** 결과를 저장했는지 */
  saved: z.boolean(),
  /** 생성 횟수에 넣었는지 */
  countedToQuota: z.boolean(),
  /** 자동 재생성이면 원래 호출의 aiUsage id */
  retryOf: z.string().nullable(),
  repairRound: z.number().int(),
  latencyMs: z.number().int(),
  createdAt: isoDateTimeSchema,

  /** 원가 (USD). 계산식은 engine-prompts.md "aiUsage 기록" */
  costUsd: z.number(),
  priceTableVersion: z.string(),
});
export type AiUsage = z.infer<typeof aiUsageSchema>;
export type NewAiUsageInput = Omit<AiUsage, "id">;
