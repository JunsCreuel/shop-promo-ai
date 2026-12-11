import { z } from "zod";
import type { P7Output, P8DoneSummary, P8Output } from "@/lib/ai/types";
import { isoDateTimeSchema, yearMonthSchema } from "./common";
import { visitNotesSchema } from "./visit";

/**
 * shops/{shopId}/monthly/{yyyy-mm} — 프리미엄 월간 계획(P7)과 리포트(P8).
 * 문서 id 는 "2026-11" 처럼 연월이다.
 */

const isObject = (v: unknown) => typeof v === "object" && v !== null;

export const MONTHLY_PLAN_STATUSES = ["none", "draft", "confirmed"] as const;
export const MONTHLY_REPORT_STATUSES = ["none", "draft", "confirmed", "sent"] as const;

export const monthlySchema = z.object({
  /** "YYYY-MM" (= 문서 id) */
  id: yearMonthSchema,
  shopId: z.string().min(1),
  /** 계획에 쓴 방문 메모 */
  visitNotes: visitNotesSchema.prefault({}),
  /** 메모를 가져온 방문 기록 id */
  visitId: z.string().nullable().default(null),

  // 계획 (P7)
  planMode: z.enum(["plan", "suggest"]).nullable().default(null),
  plan: z.custom<P7Output>(isObject).nullable().default(null),
  planStatus: z.enum(MONTHLY_PLAN_STATUSES).default("none"),
  planGenerationId: z.string().nullable().default(null),

  // 리포트 (P8)
  managerNotes: z.string().default(""),
  ownerNumbers: z.string().default(""),
  lastMonthNotes: z.string().default(""),
  doneSummary: z.custom<P8DoneSummary>(isObject).nullable().default(null),
  report: z.custom<P8Output>(isObject).nullable().default(null),
  reportStatus: z.enum(MONTHLY_REPORT_STATUSES).default("none"),
  reportGenerationId: z.string().nullable().default(null),

  updatedByUid: z.string().default(""),
  updatedAt: isoDateTimeSchema,
});
export type Monthly = z.infer<typeof monthlySchema>;
export type MonthlyUpdate = Partial<
  Omit<z.input<typeof monthlySchema>, "id" | "shopId" | "updatedAt">
>;
