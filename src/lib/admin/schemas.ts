import { z } from "zod";
import { INSTAGRAM_TOPICS } from "@/lib/ai/types";
import { BANNER_TYPES, MONTHLY_PLAN_STATUSES, MONTHLY_REPORT_STATUSES } from "@/lib/types";
import { dateField, yearMonthField } from "./dates";
import { zText } from "./text";

/**
 * 매니저 API(/api/admin/*) 요청 본문 검사 (zod).
 * - 글은 zText 로 제어 문자를 지우고 글자 수를 잰다.
 * - shopId·managerUid 는 본문에서 받지 않는다 (주소의 가게 id + 로그인한 매니저로 서버가 정함).
 *   본문에 넣어 보내도 zod 가 버린다.
 */

/** Firestore 문서 id 로 쓸 수 있는 값 (영문·숫자·-·_ 1~128자). 슬래시(/) 같은 경로 문자를 막는다. */
export const DOC_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
export const docIdSchema = z.string().regex(DOC_ID_PATTERN, "id 형식이 맞지 않아요.");

// ── 매니저 메모 ──
export const MANAGER_MEMO_MAX = 2000;
export const memoBodySchema = z.object({
  managerMemo: zText({ max: MANAGER_MEMO_MAX }),
});

// ── 방문 기록 ──
export const VISIT_LIMITS = {
  notes: 4000,
  noteField: 1000,
  todoText: 200,
  todoCount: 30,
  photos: 30,
  photoNote: 200,
} as const;

const noteField = zText({ max: VISIT_LIMITS.noteField });

/** 방문 메모 (P7 의 <visit_notes> 와 같은 필드) */
export const visitNotesInputSchema = z.object({
  atmosphere: noteField,
  signature: noteField,
  ownerConcerns: noteField,
  monthSchedule: noteField,
  photosTaken: z
    .array(z.object({ id: docIdSchema, note: zText({ max: VISIT_LIMITS.photoNote, line: true }) }))
    .max(VISIT_LIMITS.photos),
  placeCheck: noteField,
  instagramCheck: noteField,
  other: noteField,
});

export const todoInputSchema = z.object({
  /** 새 할 일이면 서버가 id 를 만든다 */
  id: docIdSchema.optional(),
  text: zText({ max: VISIT_LIMITS.todoText, min: 1, line: true }),
  done: z.boolean(),
});

const visitFields = {
  date: dateField,
  notes: zText({ max: VISIT_LIMITS.notes }),
  visitNotes: visitNotesInputSchema,
  todo: z.array(todoInputSchema).max(VISIT_LIMITS.todoCount, `할 일은 ${VISIT_LIMITS.todoCount}개까지예요.`),
  nextVisitAt: dateField.nullable(),
};

/** POST /api/admin/shops/[id]/visits */
export const visitCreateSchema = z.object(visitFields);
export type VisitCreateBody = z.infer<typeof visitCreateSchema>;

/** PATCH /api/admin/shops/[id]/visits/[visitId] — 바꿀 칸만 보낸다 (기본값을 채우지 않음) */
export const visitUpdateSchema = z
  .object(visitFields)
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), "바꿀 내용이 없어요.");
export type VisitUpdateBody = z.infer<typeof visitUpdateSchema>;

// ── 월간 계획·리포트 ──
export const MONTHLY_LIMITS = {
  lastMonthNotes: 2000,
  managerNotes: 4000,
  ownerNumbers: 2000,
  kakaoMessage: 1000,
  /** 리포트 글의 권장 최대 글자 수 (engine-prompts.md P8: 600자 이하) */
  kakaoRecommended: 600,
  suggestionTitle: 60,
  suggestionWhy: 400,
  suggestionAction: 300,
  planText: 500,
  planListItem: 300,
  planListCount: 20,
} as const;

/** PATCH /api/admin/shops/[id]/monthly/[yearMonth] — 계획·리포트에 넣을 메모 */
export const monthlyNotesSchema = z
  .object({
    lastMonthNotes: zText({ max: MONTHLY_LIMITS.lastMonthNotes }),
    managerNotes: zText({ max: MONTHLY_LIMITS.managerNotes }),
    ownerNumbers: zText({ max: MONTHLY_LIMITS.ownerNumbers }),
    visitId: docIdSchema.nullable(),
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), "바꿀 내용이 없어요.");
export type MonthlyNotesBody = z.infer<typeof monthlyNotesSchema>;

/** POST .../plan, .../report — AI 가 만든 생성 기록을 이 달의 계획·리포트로 저장 */
export const adoptGenerationSchema = z.object({
  generationId: docIdSchema,
  /** 계획: 메모를 가져온 방문 기록 (그 방문 메모를 함께 남긴다) */
  visitId: docIdSchema.nullable().optional(),
});

const planText = zText({ max: MONTHLY_LIMITS.planText });
const planList = z.array(zText({ max: MONTHLY_LIMITS.planListItem, min: 1, line: true })).max(MONTHLY_LIMITS.planListCount);

/**
 * PUT .../plan — 매니저가 고친 계획 글.
 * 날짜·주제·담당·연결된 메뉴/이벤트 같은 "모양"은 저장된 계획에서 그대로 가져오고, 글만 바꾼다 (planEdits.ts).
 */
export const planEditsSchema = z.object({
  monthGoal: z.object({ goal: planText, reason: planText }),
  weeks: z
    .array(
      z.object({
        theme: planText,
        instagramPosts: z.array(z.object({ detail: planText, photoNeeded: planText })).max(20),
        banners: z.array(z.object({ reason: planText, detail: planText })).max(10),
        placeNews: z.array(z.object({ detail: planText })).max(10),
      }),
    )
    .max(6),
  setupTasks: planList,
  ownerAsks: planList,
  checkMetrics: planList,
  nextVisitChecks: planList,
});
export type PlanEdits = z.infer<typeof planEditsSchema>;

export const planSaveSchema = z.object({
  edits: planEditsSchema,
  status: z.enum(["draft", "confirmed"]),
  /** 고치기 시작할 때의 생성 기록 id. 그 사이 계획을 다시 만들었으면 409 (엉뚱한 계획에 덮어쓰지 않게) */
  baseGenerationId: docIdSchema.nullable(),
});

const reportSuggestionSchema = z.object({
  title: zText({ max: MONTHLY_LIMITS.suggestionTitle, min: 1, line: true }),
  why: zText({ max: MONTHLY_LIMITS.suggestionWhy }),
  ownerAction: zText({ max: MONTHLY_LIMITS.suggestionAction }),
});

/** PUT .../report — 매니저가 고친 리포트 + 상태 (확인 완료·보냄) */
export const reportSaveSchema = z.object({
  kakaoMessage: zText({ max: MONTHLY_LIMITS.kakaoMessage, min: 1 }),
  nextMonthSuggestions: z.array(reportSuggestionSchema).max(3),
  status: z.enum(MONTHLY_REPORT_STATUSES).exclude(["none"]),
  baseGenerationId: docIdSchema.nullable(),
});

// ── AI 생성 결과 검사 (생성 기록 output 을 저장하기 전에) ──
// 모듈 A 의 서버 검사를 통과한 값이지만, 화면이 깨지지 않도록 모양을 한 번 더 본다.

const s = z.string().max(4000);
const dateOrEmpty = z.string().max(10);

export const p7OutputSchema = z.object({
  monthGoal: z.object({ goal: s, reason: s }),
  setupTasks: z.array(s).max(50),
  weeks: z
    .array(
      z.object({
        weekIndex: z.number().int(),
        theme: s,
        instagramPosts: z
          .array(
            z.object({
              suggestedDate: dateOrEmpty,
              topic: z.enum(INSTAGRAM_TOPICS),
              format: z.enum(["feed", "carousel", "reels"]),
              doer: z.enum(["manager", "owner"]),
              detail: s,
              menuId: s,
              eventId: s,
              noticeText: s,
              photoId: s,
              photoNeeded: s,
            }),
          )
          .max(50),
        banners: z
          .array(
            z.object({
              bannerType: z.enum(BANNER_TYPES),
              reason: s,
              detail: s,
              neededBy: dateOrEmpty,
              eventId: s,
              noticeText: s,
            }),
          )
          .max(20),
        placeNews: z
          .array(
            z.object({
              suggestedDate: dateOrEmpty,
              topic: z.enum(["event", "notice"]),
              detail: s,
              eventId: s,
              noticeText: s,
            }),
          )
          .max(20),
      }),
    )
    .max(6),
  ownerAsks: z.array(s).max(50),
  checkMetrics: z.array(s).max(50),
  nextVisitChecks: z.array(s).max(50),
});

export const p8OutputSchema = z.object({
  kakaoMessage: s,
  nextMonthSuggestions: z.array(z.object({ title: s, why: s, ownerAction: s })).max(10),
  numbersUsed: z.array(s).max(100),
});

export { yearMonthField, MONTHLY_PLAN_STATUSES };
