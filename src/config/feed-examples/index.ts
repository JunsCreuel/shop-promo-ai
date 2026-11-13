import type { EventIndustry } from "@/config/bannedExpressions";
import type { Country } from "@/lib/locale/locales";
import aesthetic from "./aesthetic.json";

/**
 * 업종별 "좋은 피드 예시" (2026-11-13 사용자 지시, 3~5개).
 * 각 예시 = 가정한 입력(input) + 본문(body) + 참고 포인트(notes). 지시문에는 본문만 넣고 notes 는 사람이 보는 메모.
 * 지시문은 구성과 말투만 참고하게 하고, 예시 속 가게 이름·가격·문장은 가져오지 못하게 한다.
 * 결과 대화 부분에 예시와 12자 이상 똑같이 이어지는 구간이 있으면 실패 (lib/event/verify.ts).
 * 에스테틱 기본 예시 5개는 사용자가 실제 원장님 계정 인기 글(2026-11, #에스테틱)의 구성·말투를 따라 새로 쓴 글. 가게·가격·날짜·동네는 지어낸 값.
 * type: A = 고민 공감형(첫 줄이 손님 고민 질문), B = 원장님 이야기형(첫 줄이 원장님 요즘 생각·계절 이야기).
 */

export type FeedExample = { id: string; type: "A" | "B"; input: string; body: string; notes: string };

export const FEED_EXAMPLES: Record<Country, Record<EventIndustry, FeedExample[]>> = {
  KR: { beauty: aesthetic as FeedExample[] },
};

export function feedExamplesFor(country: Country, industry: EventIndustry): FeedExample[] {
  return FEED_EXAMPLES[country]?.[industry] ?? [];
}
