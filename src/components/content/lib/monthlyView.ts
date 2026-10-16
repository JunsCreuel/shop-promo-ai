import { z } from "zod";
import { INSTAGRAM_TOPICS } from "@/lib/ai/types";
import { isRealDate } from "./captions";

/**
 * "이번 달 올릴 거리"(P7 주제 추천 모드) 를 화면에 보여 줄 모양.
 * 저장된 생성 기록의 output 은 unknown 이라서, 화면에 보내기 전에 이 스키마로 걸러 필요한 칸만 남긴다.
 * (주제 추천 모드는 인스타그램 게시물만 채운다 — engine-prompts.md P7 [params.mode] suggest)
 */

const str = z.string().catch("");

export const suggestPostSchema = z.object({
  suggestedDate: str,
  topic: z.enum(INSTAGRAM_TOPICS).catch("seasonalTip"),
  detail: str,
  menuId: str,
  eventId: str,
  noticeText: str,
  photoId: str,
  photoNeeded: str,
});
export type SuggestPost = z.infer<typeof suggestPostSchema>;

export const suggestViewSchema = z.object({
  monthGoal: z.object({ goal: str, reason: str }).catch({ goal: "", reason: "" }),
  weeks: z
    .array(
      z.object({
        weekIndex: z.number().int().catch(0),
        theme: str,
        instagramPosts: z.array(suggestPostSchema).catch([]),
      }),
    )
    .catch([]),
  ownerAsks: z.array(z.string()).catch([]),
});
export type SuggestView = z.infer<typeof suggestViewSchema>;

/** 생성 기록 output → 화면용 (모양이 틀리면 null) */
export function toSuggestView(output: unknown): SuggestView | null {
  const parsed = suggestViewSchema.safeParse(output);
  if (!parsed.success) return null;
  const view = parsed.data;
  return view.weeks.some((w) => w.instagramPosts.length > 0) || view.monthGoal.goal ? view : null;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** "2026-10-20" → "10월 20일(화)" (틀린 날짜면 "") */
export function formatMonthDay(date: string): string {
  if (!isRealDate(date)) return "";
  const [y, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일(${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
}
