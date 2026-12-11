import { z } from "zod";

/**
 * 여러 컬렉션이 같이 쓰는 기본 타입.
 * 각 타입은 "zod 스키마(검사용)" + "TypeScript 타입(z.infer)" 짝으로 만든다.
 */

// ── 요금제 ──
export const PLAN_IDS = ["lite", "standard", "premium"] as const;
export const planIdSchema = z.enum(PLAN_IDS);
export type PlanId = z.infer<typeof planIdSchema>;

// ── 사용자 역할 ──
export const USER_ROLES = ["owner", "manager"] as const;
export const userRoleSchema = z.enum(USER_ROLES);
/** owner = 원장님(가게 주인), manager = 방문 매니저(운영자) */
export type UserRole = z.infer<typeof userRoleSchema>;

// ── 누가 실행했나 (AI 호출·생성 기록) ──
export const TRIGGERED_BY = ["owner", "manager", "system"] as const;
export const triggeredBySchema = z.enum(TRIGGERED_BY);
/** system = 서버의 자동 재생성·자동 검사 */
export type TriggeredBy = z.infer<typeof triggeredBySchema>;

// ── 날짜·시각 ──
/** ISO 시각 문자열 (UTC). 예: "2026-10-16T01:23:45.000Z" */
export const isoDateTimeSchema = z.string().min(1);
/** 날짜 "YYYY-MM-DD" */
export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD 형식이어야 해요.");
/** 연월 "YYYY-MM" */
export const yearMonthSchema = z.string().regex(/^\d{4}-\d{2}$/, "YYYY-MM 형식이어야 해요.");

// ── 문구 출처 ──
/** ai = AI 후보를 고른 것, owner = 사람이 직접 쓴 것(원장님 또는 대신 고친 매니저) */
export const copySourceSchema = z.enum(["ai", "owner"]);
export type CopySource = z.infer<typeof copySourceSchema>;

/** 채택된 문구 한 칸. 랜딩·배너 문구가 모두 이 모양으로 저장된다. */
export const adoptedTextSchema = z.object({
  text: z.string(),
  source: copySourceSchema,
  /** AI 후보를 고른 경우 그 생성 기록 id (shops/{shopId}/generations/{id}) */
  generationId: z.string().nullable().default(null),
  updatedAt: isoDateTimeSchema,
});
export type AdoptedText = z.infer<typeof adoptedTextSchema>;

// ── 공개 전 AI 검사(P9) 상태 ──
/** none = 아직 검사 안 함, failed = 검사 호출 실패(코드 검사만 통과) */
export const P9_STATUSES = ["none", "pass", "warn", "block", "failed"] as const;
export const p9StatusSchema = z.enum(P9_STATUSES);
export type P9Status = z.infer<typeof p9StatusSchema>;
