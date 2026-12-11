import { exampleFor } from "./examples";
import type { IndustryId } from "./brief";
import type { Purpose } from "./options";
import { exampleDateClash, type Situation } from "./situations";

/**
 * 상황마다 예시 한 줄 + 메뉴 칸 자리 글 (2026-11-26 대표 승인 빈칸 채우기 P-013 묶음 D, 2026-11-28 P-019 대화형 만들기로 옮김).
 * line 의 [ ] = 사장님이 바꿀 낱말 (메뉴 · 가격 · 날짜). 보일 때는 fillOf 로 [ ] 를 뺀다.
 * 빈 글("") = 예시 없이 상황 이름만 (2026-11-27 카피·디자인 기준집 3장: 상황 이름을 풀어 읽기만 하는 줄은 삭제).
 * menu = 그 상황에 맞는 메뉴 칸 자리 글 [이름, 가격] (P-018 D1: 업종 공통 "돼지국밥 9000"이 고른 상황과 안 맞았음). 없으면 업종 공통 예시.
 * 음식점 신메뉴는 상품 칸 견본 그림(looks/food/darktable · situations/food-new = 해물 순두부찌개 9,000원)과 같은 음식 (P-018 D2).
 * 예시 숫자는 예시일 뿐이라 주문에 그대로 옮기지 않는다 (untouchedWord 로 한 번 짚는다).
 * 줄은 문장이 아니라 포스터에 들어갈 이름꼴로 (P-026, 2026-11-29 대표 "포스터에는 문장을 넣지 마 — 새로 나왔어요 · ~해요 · ~에요"): "신메뉴 [해물 순두부찌개]" · "[11월 30일] 오픈" · "[12월 24일~26일] 휴무".
 */
const EXAMPLES: Readonly<Record<string, { line: string; menu?: readonly [string, string] }>> = {
  "food-new": { line: "신메뉴 [해물 순두부찌개]", menu: ["해물 순두부찌개", "9000"] },
  "food-sale": { line: "[신메뉴] 첫 주 [20%] 할인", menu: ["해물 순두부찌개", "9000"] },
  // 2026-11-25 P-002 측정: "점심 할인"을 만들려는 사장님이 할인이라는 말이 있는 "신메뉴 할인"과 사이에서 멈칫 → 예시에 할인이 보이게
  "food-lunch": { line: "평일 점심 [정식] [9,000원] → [8,000원]", menu: ["점심 정식", "8000"] },
  "food-group": { line: "회식 [20명]까지 예약 가능", menu: ["회식 코스", "35000"] },
  "food-open": { line: "[11월 30일] 오픈" },
  "food-season": { line: "겨울 한정 [굴국밥]", menu: ["굴국밥", "11000"] },
  "food-delivery": { line: "" },
  "food-price": { line: "" },
  "food-tip": { line: "" },
  "food-holiday": { line: "[12월 24일~26일] 휴무" },
  "cafe-new": { line: "겨울 한정 [유자 에이드]", menu: ["유자 에이드", "6000"] },
  "cafe-limited": { line: "주말 한정 [치즈케이크]", menu: ["치즈케이크", "6500"] },
  "cafe-sale": { line: "[아메리카노] 1+1", menu: ["아메리카노", "4500"] },
  "cafe-open": { line: "[12월 1일] 오픈" },
  "cafe-order": { line: "[크리스마스 케이크] 예약", menu: ["크리스마스 케이크", "38000"] },
  "cafe-goods": { line: "[원두 200g] 판매", menu: ["원두 200g", "15000"] },
  "cafe-stamp": { line: "[10잔] 적립 시 [1잔] 무료" },
  "cafe-price": { line: "" },
  "cafe-tip": { line: "" },
  "cafe-holiday": { line: "[12월 24일~26일] 휴무" },
  "fitness-membership": { line: "[3개월] 회원권 할인", menu: ["3개월 회원권", "180000"] },
  // 사람 소개는 예시 대신 "소개할 분 사진이 꼭 필요해요" — 누르기 전에 알아야 할 조건이라
  "fitness-class": { line: "저녁 [필라테스반] 개설", menu: ["필라테스반 주 2회", "160000"] },
  "fitness-trial": { line: "체험 수업 [1회] 무료", menu: ["1개월 회원권", "70000"] },
  "fitness-timetable": { line: "" },
  "fitness-pt": { line: "PT [10회] 첫 달 할인", menu: ["PT 10회", "500000"] },
  "fitness-challenge": { line: "[30일] 챌린지 모집", menu: ["30일 챌린지", "99000"] },
  "fitness-tip": { line: "" },
  "fitness-holiday": { line: "[12월 24일~26일] 휴무" },
  "fitness-move": { line: "" },
  // 2026-12-04 에스테틱 열림
  "skin-new": { line: "신규 [수분 관리]", menu: ["수분 관리", "70000"] },
  "skin-sale": { line: "[얼굴 관리] [20%] 할인", menu: ["얼굴 관리", "80000"] },
  "skin-welcome": { line: "첫 방문 [20%] 할인", menu: ["수분 관리", "70000"] },
  "skin-season": { line: "겨울 [보습 관리]", menu: ["보습 관리", "69000"] },
  "skin-membership": { line: "관리 [10회] 패키지", menu: ["수분 관리 10회", "550000"] },
  "skin-anniversary": { line: "[얼굴 관리] [20%] 할인", menu: ["얼굴 관리", "80000"] },
  "skin-price": { line: "" },
  "skin-tip": { line: "" },
  "skin-holiday": { line: "[12월 24일~26일] 휴무" },
  "skin-move": { line: "" },
  // 2026-12-04 병원 열림
  "clinic-treatment": { line: "[초음파 리프팅] 시술" },
  "clinic-hours": { line: "" },
  "clinic-holiday": { line: "[12월 24일~26일] 휴진" },
  "clinic-parking": { line: "" },
  "clinic-open": { line: "[내과] 개원" },
  "clinic-checkup": { line: "[국가 건강검진] 예약 접수" },
  "clinic-vaccine": { line: "[독감] 예방접종 시작" },
};

/** 예시 한 줄 → 보이는 글(text)과 바꿀 낱말(words). 예시가 없는 상황이면 빈 글 */
export function fillOf(id: string | undefined): { text: string; words: string[] } {
  return parseLine((id && EXAMPLES[id]?.line) || "");
}
/** "송년회 [20명]까지 예약 가능" 꼴의 한 줄 (먼저 제안의 글 틀도 같은 꼴, agent/firstOffer.ts) */
export function parseLine(raw: string): { text: string; words: string[] } {
  return {
    text: raw.replace(/[[\]]/g, ""),
    words: Array.from(raw.matchAll(/\[([^\]]+)\]/g), (m) => m[1]),
  };
}

/** 예시 표에 있는 상황인가 (빈 글 "" 이어도 표에 있으면 true — 열린 업종) */
export const inExamples = (id: string | undefined) =>
  id !== undefined && Object.prototype.hasOwnProperty.call(EXAMPLES, id);

/**
 * "알릴 내용"에 미리 넣을 예시. 예시 날짜가 필수 날짜 칸(오픈 날짜 · 쉬는 날)과 겹치는 상황만 넣지 않는다 —
 * 한쪽만 고치면 다른 날짜 둘이 홍보물에 들어가서 (2026-11-27 P-014 #8 팀장 결정, situations.ts exampleDateClash).
 */
export function prefillOf(s: Situation): string {
  const f = fillOf(s.id);
  return exampleDateClash(s, f.words) ? "" : f.text;
}

/**
 * 예시의 바꿀 낱말을 하나도 안 고쳤으면 첫 낱말 (한 번 짚어 줄 곳), 고쳤거나 예시가 없으면 null.
 * 예시 그대로 홍보물이 나가지 않게 (빈칸 채우기 P-013, P-018 D3: PC 오른쪽 "만들기"는 이 검사를 건너뛰었음 → 대화의 보내기·만들기가 같이 씀)
 */
export function untouchedWord(situationId: string | undefined, content: string): string | null {
  const { words } = fillOf(situationId);
  return words.length > 0 && words.every((w) => content.includes(w)) ? words[0] : null;
}

/** 그 상황 예시의 메뉴 [이름, 가격] (없으면 undefined) — 예시 줄 빈칸이 메뉴 이름인지 볼 때 (P-023 carryOver) */
export function exampleMenuOf(
  situationId: string | undefined,
): readonly [string, string] | undefined {
  return situationId ? EXAMPLES[situationId]?.menu : undefined;
}

/** 메뉴 칸 자리 글: 고른 상황의 예시 음식 · 가격, 없으면 업종 공통 예시 (P-018 D1) */
export function menuExample(
  situationId: string | undefined,
  industry: IndustryId | "",
  purpose: Purpose,
): { name: string; price: string } {
  const m = situationId ? EXAMPLES[situationId]?.menu : undefined;
  if (m) return { name: m[0], price: m[1] };
  const ex = exampleFor(industry, purpose);
  return { name: ex.menuName, price: ex.menuPrice };
}
