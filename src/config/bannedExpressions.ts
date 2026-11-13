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
    // 효과를 약속하는 표현 기본값 (2026-11-13, 사용자 승인한 초안). "확실히"·"완벽하게"는 단독으로 넣으면
    // "예약을 확실히 잡아 드려요" 같은 정상 문장도 걸려서 효과 문장 꼴로만 넣었다. "붓기 제거"·"디톡스"는 일단 뺌
    beauty: [
      "치료",
      "완치",
      "처방",
      "진료",
      "의학적",
      "효과 보장",
      "100% 효과",
      "확실히 빠",
      "완벽하게 개선",
      "완벽한 효과",
      "즉시 효과",
      "바로 효과",
      "한 번에 해결",
      "1회만에",
      "영구적",
      "부작용 없",
      "통증 없",
      "주름 제거",
      "지방 분해",
      "살이 빠",
      "독소 배출",
      "피부 재생",
      "셀룰라이트 제거",
      "체형 교정",
      "리프팅 효과 보장",
      // 여기에 한 줄씩 추가
    ],
  },
};

export function bannedFor(country: Country, industry: EventIndustry): string[] {
  return BANNED_EXPRESSIONS[country]?.[industry] ?? [];
}

/**
 * 지어내기 쉬운 가게·시술 특징 낱말 (2.1, 2026-11-13 사용자 승인 D-3).
 * 결과 문구에 이 낱말이 나오는데 사장님 입력(가게 특징·시술 이름·관리 순서·추천 대상·대상·조건·소개·주의사항)에 없으면 실패.
 * 띄어쓰기는 무시하고 찾는다. 나라 → 업종 별로 둔다.
 */
export const INVENTABLE_FEATURES: Record<Country, Record<EventIndustry, string[]>> = {
  KR: {
    beauty: ["주차", "여성 전용", "남성 전용", "1인실", "1인 룸", "프라이빗", "예약제", "샤워", "단독 룸", "단독룸", "무료 음료", "커플룸", "커플 룸", "파우더룸", "개인 룸"],
  },
};

export function inventableFor(country: Country, industry: EventIndustry): string[] {
  return INVENTABLE_FEATURES[country]?.[industry] ?? [];
}

/**
 * 손님 이야기·후기를 지어낸 것처럼 읽히는 낱말 (2026-11-13 사용자 지시).
 * 결과 문구(대화 부분과 모든 칸)에 나오는데 사장님 입력(원장님 한마디·소개·대상·주의사항 등)에 이 낱말이 없으면 실패.
 * 띄어쓰기는 무시하고 찾는다. "고객"은 대상·조건(예: 첫 방문 고객)에 자주 들어가 빼고, "고객님"만 넣었다.
 */
export const STORY_WORDS: Record<Country, Record<EventIndustry, string[]>> = {
  KR: {
    beauty: ["손님", "고객님", "후기", "다녀가", "다녀오", "만족하셨", "리뷰"],
  },
};

export function storyWordsFor(country: Country, industry: EventIndustry): string[] {
  return STORY_WORDS[country]?.[industry] ?? [];
}
