import type { Country } from "@/lib/locale/locales";

/**
 * 결과 문구에 쓰면 안 되는 표현 (나라 → 업종 → 목록). 나라마다 광고 규정이 달라 나라별로 나눈다.
 * 내용은 사용자가 채운다 (2026-11-13 사용자 지시: "설정 자리만 만들고 목록 내용은 내가 채울게").
 * 띄어쓰기를 무시하고 찾는다 (예: "피부 재생" 을 넣으면 "피부재생" 도 걸림).
 * 걸리면 lib/event/verify.ts 가 실패로 보고 한 번 다시 만든다.
 */

export const EVENT_INDUSTRIES = ["beauty"] as const;
export type EventIndustry = (typeof EVENT_INDUSTRIES)[number];

export const BANNED_EXPRESSIONS: Record<Country, Record<EventIndustry, string[]>> = {
  KR: {
    beauty: [
      // 여기에 한 줄씩 추가 (예: "치료",)
    ],
  },
};

export function bannedFor(country: Country, industry: EventIndustry): string[] {
  return BANNED_EXPRESSIONS[country]?.[industry] ?? [];
}
