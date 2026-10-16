import { z } from "zod";
import { isoDateTimeSchema, p9StatusSchema, triggeredBySchema } from "./common";
import { promptIdSchema } from "./prompt";

/**
 * shops/{shopId}/generations/{id} — AI 생성 결과 원본 (후보 전체).
 * 원장님이 고른 문구는 content/landing, content/banners 등에 따로 저장한다.
 */
export const generationSchema = z.object({
  id: z.string().min(1),
  promptId: promptIdSchema,
  /** 예: "P0.v1+P1.v1" */
  promptVersion: z.string(),
  schemaVersion: z.string().default(""),
  /** 그 호출의 <params> */
  params: z.unknown(),
  /** 서버 검사를 통과한 출력 (출력 타입은 lib/ai/types.ts 의 PromptOutputMap) */
  output: z.unknown(),
  /** 사용한 가게 데이터 부분의 해시. 가게 정보가 바뀌면 "다시 만들기 권장" 표시에 쓴다. */
  sourceHash: z.string(),
  triggeredBy: triggeredBySchema,
  /** 버튼을 누른 사람 uid (system 이면 "") */
  triggeredByUid: z.string().default(""),
  /** P9 를 거친 경우 그 결과 */
  p9Status: p9StatusSchema.optional(),
  /** 서버 검사 경고 */
  warnings: z.array(z.string()).default([]),
  /** 이 생성에 쓰인 aiUsage 문서 id 들 (자동 재생성 포함) */
  aiUsageIds: z.array(z.string()).default([]),
  createdAt: isoDateTimeSchema,
});
export type Generation = z.infer<typeof generationSchema>;
export type NewGenerationInput = Omit<z.input<typeof generationSchema>, "id" | "createdAt">;
