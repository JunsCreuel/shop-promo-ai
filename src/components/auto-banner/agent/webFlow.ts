import { WEB_LOOKS, WEB_REAL_LOOKS } from "@/components/admin/fullDraft";
import { WEB_KEYS, type Brief } from "../brief";
import { ALL_CUSTOMER_LOOKS, type CustomerLook } from "../fullEngine";
import type { SituationText } from "../situations";
import { WEB_EVENT_LOOK_SWAP, isWebEventId, webEventById, type WebEventId } from "../webEvents";
import { placeAllows, placeLooks, webPlaceById, type WebPlaceId } from "../webPlaces";
import { webGoodsKind } from "../webGoods";

/**
 * 웹배너 문답 (P-028 C, 2026-12-01 대표 "웹배너 = 추천대로: 손님은 온라인 판매자 · 이벤트 중심 + 배달앱 가게 배너, 업종 대신 이벤트 종류").
 * 상품이 웹배너면 업종 · 홍보 대신 올릴 곳 → 파는 상품 → 이벤트 → 혜택 · 기간 · 조건 → 상품 사진을 묻는다 (차례는 chatFlow.ts).
 * 이벤트 표 = 포스터 디자인팀 webEvents.ts, 올릴 곳 크기 표 = webPlaces.ts (약속 docs/agents/round1/P-027-web-banner.md).
 * 값은 주문서에 둔다: 이벤트 id = brief.situation (서버까지 그대로), 혜택 · 기간 = 가게 칸 benefit · period, 나머지 = brief.extra 아래 열쇠.
 */
export { WEB_KEYS };

/**
 * 웹배너 부탁 글의 올릴 곳 · 이벤트 낱말 (P-029 A 3, 2026-12-01 손님 시험: "배민 쿠폰 웹배너 만들어 줘"가 말풍선 "따로 없어요"가 되고 다시 물었음).
 * 분명한 낱말만 — 스마트스토어 · 쇼핑몰처럼 크기가 갈리는 곳은 "어디에 올리실 거예요?"로 묻는다. 순서 = 먼저 맞는 것 (1+1 · 쿠폰이 할인보다 앞).
 */
const PLACE_WORDS: readonly [WebPlaceId, RegExp][] = [
  ["delivery", /배민|배달의\s*민족|배달\s*앱|요기요|쿠팡\s*이츠|땡겨요/],
  ["kakao", /카카오|카톡/],
  ["mallmobile", /모바일\s*메인/],
  ["mallpc", /PC\s*메인|피씨\s*메인/i],
];
const EVENT_WORDS: readonly [WebEventId, RegExp][] = [
  ["web-1plus1", /1\s*\+\s*1|원\s*플러스\s*원/],
  ["web-coupon", /쿠폰/],
  ["web-point", /적립|포인트/],
  ["web-attend", /출석/],
  ["web-signup", /회원\s*가입|가입\s*혜택/],
  ["web-brand", /브랜드\s*데이/],
  ["web-new", /신상|입고|신제품|새\s*상품|출시/],
  ["web-sale", /할인|세일|기획전|%|반값/],
];
export function webGuess(text: string): { place?: WebPlaceId; event?: WebEventId } {
  const place = PLACE_WORDS.find(([, re]) => re.test(text))?.[0];
  const event = EVENT_WORDS.find(([, re]) => re.test(text))?.[0];
  return { ...(place ? { place } : {}), ...(event ? { event } : {}) };
}

/**
 * 웹배너 파는 상품 낱말 (P-029 A 후속, 2026-12-01 운영 시험: "엄마떡볶이 처음 주문 3,000원 쿠폰"인데 "어떤 상품을 파세요?"를 다시 물음).
 * 글(가게 이름 속 포함)에서 먼저 나온 음식 · 음료 이름 — 짐작이라 화면은 "○○ 맞나요?"로 확인만 받는다.
 */
const ITEM_WORDS = [
  "떡볶이",
  "김밥",
  "순대",
  "튀김",
  "라면",
  "라멘",
  "우동",
  "국밥",
  "쌀국수",
  "국수",
  "냉면",
  "마라탕",
  "짜장면",
  "짬뽕",
  "탕수육",
  "닭갈비",
  "찜닭",
  "치킨",
  "피자",
  "햄버거",
  "버거",
  "족발",
  "보쌈",
  "돈가스",
  "돈까스",
  "초밥",
  "삼겹살",
  "갈비",
  "곱창",
  "샐러드",
  "샌드위치",
  "도시락",
  "아메리카노",
  "커피",
  "라떼",
  "케이크",
  "마카롱",
  "베이글",
  "도넛",
  "쿠키",
  "빙수",
  "와플",
  "크로플",
  "빵",
];
export function webItemGuess(text: string): string | undefined {
  let best: { at: number; w: string } | undefined;
  for (const w of ITEM_WORDS) {
    const at = text.indexOf(w);
    if (at >= 0 && (!best || at < best.at || (at === best.at && w.length > best.w.length)))
      best = { at, w };
  }
  return best?.w;
}

/** 이 상품이 웹배너 문답인가 */
export function isWebGoods(size: string | undefined): boolean {
  return size === "web";
}

const isCustomerLook = (l: string): l is CustomerLook =>
  (ALL_CUSTOMER_LOOKS as readonly string[]).includes(l);

/**
 * 웹배너에서 고를 수 있는 디자인 (예전 음식점 · 카페 · 헬스 디자인은 뺌, 대표 "관계없는 것 빼"):
 * 새 틀 여섯이 앞 (P-028 F, 포스터 디자인팀 시험 8장 통과 — 대표 "PPT 템플릿 같다" → 디자인 손맛 + 레퍼런스 10~13) → 예전 틀 셋.
 * 빛나는 숫자(wbglow)는 아직 손님 목록에 없음. 늘리는 크기에서는 이음매가 보이는 바탕 틀을 뺌 (webPlaces placeAllows).
 */
const WEB_HIDDEN: ReadonlySet<string> = new Set(["wbglow"]);
const WEB_ORDER: readonly CustomerLook[] = [
  "wbmotif",
  "wbphoto",
  "wbcircle",
  "wbsale",
  "wbweek",
  "wbdeliver",
  ...WEB_LOOKS,
];
/**
 * 양쪽 글 + 가운데 상품 (P-030 WB11, P-032 ② 2026-12-01 손님 목록에 엶): 상품 사진이 있을 때 맞는 틀 — 설명 문장 대신 순서로,
 * 사진이 없으면 맨 뒤 · 있으면 둘째 (webEventLooks 의 "알아서" 둘째 칸과 같은 자리).
 */
const PHOTO_LOOK: CustomerLook = "wbbridge";
export function webChoices(place: string | undefined, photo = false): CustomerLook[] {
  const p = webPlaceById(place);
  const all = [...WEB_ORDER, ...WEB_REAL_LOOKS.filter((l) => !WEB_ORDER.includes(l))].filter(
    (l) => !WEB_HIDDEN.has(l) && placeAllows(p, l),
  );
  if (!all.includes(PHOTO_LOOK)) return all;
  const rest = all.filter((l) => l !== PHOTO_LOOK);
  return photo ? [rest[0], PHOTO_LOOK, ...rest.slice(1)].filter(Boolean) : [...rest, PHOTO_LOOK];
}

/**
 * 그릴 칸: 고른 디자인이 먼저, 남은 칸은 이벤트 · 크기 추천 (webPlaces placeLooks — 이벤트 기본 틀 → 남은 웹배너 틀 → 업종 결 없는 가로 디자인).
 * item = 파는 상품 (brief.extra[WEB_KEYS.item]) — 상품 종류에 안 맞는 틀을 알아서 칸에서 뺀다 (포스터 디자인팀 P-030 webGoods).
 * photo = 사장님 상품 사진이 있음 — 병 · 용기 상품이면 양쪽 글 + 가운데 상품을 둘째 칸에
 */
export function webLooks(
  chosen: readonly CustomerLook[],
  count: number,
  event: string | undefined,
  place: string | undefined,
  item = "",
  photo = false,
): CustomerLook[] {
  const choices = webChoices(place);
  const ok = chosen.filter((l) => choices.includes(l)).slice(0, count);
  const fill = placeLooks(place, event, count + ok.length, webGoodsKind(item), photo)
    .filter(isCustomerLook)
    .filter((l) => !ok.includes(l));
  return [...ok, ...fill].slice(0, count);
}

/**
 * 이벤트에 안 맞는 틀(스티커 — 혜택 줄을 배지로 한 번 더 그리고 각도 글자가 샘)을 목록에서 뺀다 (포스터 디자인팀 edb2f2a WEB_EVENT_LOOK_SWAP,
 * 팀장 2026-12-01 "웹배너 · 온라인 피드 이벤트용 목록에서 빼기 — 서버가 바꿔 그리는 것보다 목록에서 빼는 것이 먼저"). 개인 탭 = 온라인 판매자 피드.
 */
export function eventSafe(
  looks: readonly CustomerLook[],
  o: { personal: boolean; situation: string },
): CustomerLook[] {
  if (!o.personal && !isWebEventId(o.situation)) return [...looks];
  return looks.filter((l) => !(l in WEB_EVENT_LOOK_SWAP));
}
/** 그릴 칸에서 뺀 틀은 서버와 같은 바꿈(스티커 → 컬러 블록)으로, 이미 있으면 목록의 다음 디자인으로 (같은 틀 두 칸 없음) */
export function eventSafeSlots(
  looks: readonly CustomerLook[],
  o: { personal: boolean; situation: string },
  pool: readonly CustomerLook[],
): CustomerLook[] {
  if (!o.personal && !isWebEventId(o.situation)) return [...looks];
  const out: CustomerLook[] = [];
  for (const l of looks) {
    const swap = WEB_EVENT_LOOK_SWAP[l] as CustomerLook | undefined;
    if (!swap) {
      if (!out.includes(l)) out.push(l);
      continue;
    }
    const next = [swap, ...eventSafe(pool, o)].find((x) => !out.includes(x) && !looks.includes(x));
    if (next) out.push(next);
  }
  return out;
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
const PLACE_BOX: Readonly<Record<string, string>> = {
  mallmobile: "aspect-[3/2]",
  delivery: "aspect-[16/7]",
  kakao: "aspect-[16/5]",
  mallpc: "aspect-[4/1]",
};
export const PLACE_BOX_RATIO: Readonly<Record<string, number>> = {
  mallmobile: 3 / 2,
  delivery: 16 / 7,
  kakao: 16 / 5,
  mallpc: 4,
};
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
