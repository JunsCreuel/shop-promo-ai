import { WEB_LOOKS } from "@/components/admin/fullDraft";
import { WEB_KEYS, type Brief } from "../brief";
import { ALL_CUSTOMER_LOOKS, type CustomerLook } from "../fullEngine";
import type { SituationText } from "../situations";
import { webEventById, type WebEventId } from "../webEvents";
import { placeAllows, placeLooks, webPlaceById } from "../webPlaces";

/**
 * 웹배너 문답 (P-028 C, 2026-12-01 대표 "웹배너 = 추천대로: 손님은 온라인 판매자 · 이벤트 중심 + 배달앱 가게 배너, 업종 대신 이벤트 종류").
 * 상품이 웹배너면 업종 · 홍보 대신 올릴 곳 → 파는 상품 → 이벤트 → 혜택 · 기간 · 조건 → 상품 사진을 묻는다 (차례는 chatFlow.ts).
 * 이벤트 표 = 포스터 디자인팀 webEvents.ts, 올릴 곳 크기 표 = webPlaces.ts (약속 docs/agents/round1/P-027-web-banner.md).
 * 값은 주문서에 둔다: 이벤트 id = brief.situation (서버까지 그대로), 혜택 · 기간 = 가게 칸 benefit · period, 나머지 = brief.extra 아래 열쇠.
 */
export { WEB_KEYS };

/** 이 상품이 웹배너 문답인가 */
export function isWebGoods(size: string | undefined): boolean {
  return size === "web";
}

const isCustomerLook = (l: string): l is CustomerLook => (ALL_CUSTOMER_LOOKS as readonly string[]).includes(l);

/** 웹배너에서 고를 수 있는 디자인: 웹배너 틀 셋 (예전 음식점 · 카페 · 헬스 디자인은 뺌, 대표 "관계없는 것 빼") — 늘리는 크기에서는 이음매가 보이는 반반을 뺌 */
export function webChoices(place: string | undefined): CustomerLook[] {
  const p = webPlaceById(place);
  return WEB_LOOKS.filter((l) => placeAllows(p, l));
}

/** 그릴 칸: 고른 디자인이 먼저, 남은 칸은 이벤트 · 크기 추천 (webPlaces placeLooks — 이벤트 기본 틀 → 남은 웹배너 틀 → 업종 결 없는 가로 디자인) */
export function webLooks(chosen: readonly CustomerLook[], count: number, event: string | undefined, place: string | undefined): CustomerLook[] {
  const choices = webChoices(place);
  const ok = chosen.filter((l) => choices.includes(l)).slice(0, count);
  const fill = placeLooks(place, event, count + ok.length).filter(isCustomerLook).filter((l) => !ok.includes(l));
  return [...ok, ...fill].slice(0, count);
}

/** 조건 줄 ("5만 원 이상 구매 시") = 사장님이 적은 줄 → 밑그림 특징 줄 앞자리 · 글자 검사 (가게 상황 칸 값과 같은 꼴, situations.ts situationText) */
export function webSituationText(b: Pick<Brief, "extra">): SituationText | null {
  const cond = (b.extra[WEB_KEYS.cond] ?? "").trim();
  return cond ? { label: "", points: [cond], values: [cond] } : null;
}

/**
 * 결과 화면 칸 비율 (P-028 C · 포스터 디자인팀 ef17a2c): 서버가 올릴 곳 크기로 이어 늘린 그림이라 16:9 칸에 넣으면 양옆이 잘린다.
 * Tailwind 가 찾을 수 있게 글자 그대로 둔다 — 값은 webPlaces WEB_PLACES 의 늘린 비율과 같다 (webFlow.test 가 봄). 16:9 그대로인 곳은 없음.
 */
const PLACE_BOX: Readonly<Record<string, string>> = { mallmobile: "aspect-[3/2]", delivery: "aspect-[16/7]", kakao: "aspect-[16/5]", mallpc: "aspect-[4/1]" };
export const PLACE_BOX_RATIO: Readonly<Record<string, number>> = { mallmobile: 3 / 2, delivery: 16 / 7, kakao: 16 / 5, mallpc: 4 };
export function placeBoxClass(place: string | undefined): string | null {
  return (place && PLACE_BOX[place]) || null;
}

/** 혜택 칸 예시 (이벤트마다, 입력창 placeholder) */
const BENEFIT_EX: Record<WebEventId, string> = {
  "web-sale": "전 상품 30% 할인",
  "web-1plus1": "1+1",
  "web-coupon": "5,000원 할인 쿠폰",
  "web-point": "구매 금액 5% 적립",
  "web-attend": "7일 출석하면 3,000원 쿠폰",
  "web-new": "신상품 10% 할인",
  "web-brand": "브랜드 전 상품 20% 할인",
  "web-signup": "가입하면 3,000원 쿠폰",
};
export function benefitExample(event: string | undefined): string {
  const e = webEventById(event);
  return e ? BENEFIT_EX[e.id as WebEventId] : "전 상품 30% 할인";
}
