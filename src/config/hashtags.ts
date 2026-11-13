import type { EventIndustry } from "@/config/bannedExpressions";
import type { Country } from "@/lib/locale/locales";

/**
 * 업종별 추천 해시태그 (2026-11-13 사용자 지시: "목록은 내가 채울게").
 * 목록이 있으면 지시문이 여기서 먼저 고르게 하고, 비어 있으면 규칙대로 만든다
 * (시술 종류 / 넓은 카테고리 / 지역+업종 / 지역+시술 / 동네+업종, 가게 이름 태그는 넣지 않음).
 * # 은 붙여도 되고 안 붙여도 된다.
 */
export const RECOMMENDED_HASHTAGS: Record<Country, Record<EventIndustry, string[]>> = {
  KR: {
    beauty: [
      // 여기에 한 줄씩 추가 (예: "#피부관리",)
    ],
  },
};

export function hashtagsFor(country: Country, industry: EventIndustry): string[] {
  return (RECOMMENDED_HASHTAGS[country]?.[industry] ?? []).map((t) => `#${t.replace(/^#+/, "").replace(/\s+/g, "")}`).filter((t) => t.length > 1);
}
