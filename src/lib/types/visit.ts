import { z } from "zod";
import { dateOnlySchema, isoDateTimeSchema } from "./common";

/**
 * 방문 메모 (P7 월간 계획의 <visit_notes> 입력과 같은 모양).
 * engine-prompts.md "프리미엄 사후관리 · 진행 순서 1" 의 필드 그대로.
 */
export const visitNotesSchema = z.object({
  atmosphere: z.string().default(""), // 가게 분위기
  signature: z.string().default(""), // 시그니처
  ownerConcerns: z.string().default(""), // 원장님 고민
  monthSchedule: z.string().default(""), // 이번 달 휴무·행사·바쁜 시기 원문
  photosTaken: z.array(z.object({ id: z.string(), note: z.string().default("") })).default([]), // 이번에 찍어 등록한 사진
  placeCheck: z.string().default(""), // 플레이스 점검 결과
  instagramCheck: z.string().default(""), // 인스타그램 프로필 점검 결과
  other: z.string().default(""),
});
export type VisitNotes = z.infer<typeof visitNotesSchema>;

export const visitTodoSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  done: z.boolean().default(false),
});
export type VisitTodo = z.infer<typeof visitTodoSchema>;

/** visits/{id} — 매니저 방문 한 번 */
export const visitSchema = z.object({
  id: z.string().min(1),
  shopId: z.string().min(1),
  managerUid: z.string().min(1),
  /** 방문한 날 "YYYY-MM-DD" */
  date: dateOnlySchema,
  /** 자유 메모 */
  notes: z.string().default(""),
  /** P7 계획에 넣는 구조화된 메모 */
  visitNotes: visitNotesSchema.prefault({}),
  todo: z.array(visitTodoSchema).default([]),
  /** 다음 방문 예정일 */
  nextVisitAt: dateOnlySchema.nullable().default(null),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});
export type Visit = z.infer<typeof visitSchema>;
export type NewVisitInput = Omit<z.input<typeof visitSchema>, "id" | "createdAt" | "updatedAt">;
