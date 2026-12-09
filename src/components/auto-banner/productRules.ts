import type { DraftInput } from "../admin/fullDraft";
import type { IndustryId } from "./brief";

/**
 * 홍보물 종류마다 다른 조건 (2026-11-20 사용자 질문 1~5회차, 사람용 기록 docs/agents/product-conditions.md).
 * 같은 업종·상황이라도 종류마다 글 양 · 주인공 · 필수 칸 · 장수가 다르다. 화면·서버가 이 표 한 곳에서 읽는다 (situations.ts 와 같은 원칙).
 * built = 지금 새 엔진으로 만들 수 있는가. 아직 아닌 종류는 답만 적어 둔 것 (시험하며 하나씩 연다).
 */
/**
 * 메뉴판을 손님에게 열었는가 (2026-11-21 사용자 "메뉴판 주문서 상품 칸은 열되 아직 닫아 놔, 확실하게 방향이 정해지면 열게").
 * false = 손님 주문서에는 "업데이트 예정" 카드, /create/menu 와 /api/auto/menu 는 관리자만. 열 때 true 로 한 줄만 바꾼다.
 */
// 2026-12-09 사이트는 손님에게 무료 체험만 (lib/site/areas.ts) → 메뉴판 · 쿠폰 · 카드뉴스는 관리자 도구로
export const MENU_OPEN = false;

/**
 * 카드뉴스를 손님에게 열었는가 (2026-11-21 사용자 "카드뉴스도 막아주고" — 아직 예전 방식이라).
 * 2026-12-04 대표 "카드뉴스랑 병원업종도 열어주고" → 대화로 만드는 화면(CardStudio)으로 엶. 결제를 열기 전이라 받지 않고 하루 횟수만 둔다 (api/auto/cardnews).
 */
// 2026-12-09 사이트는 손님에게 무료 체험만 (lib/site/areas.ts) → 카드뉴스는 관리자 도구로 닫음
export const CARDS_OPEN = false;

/** 블로그 대화를 손님에게 열었는가 (2026-12-04, components/blog/BlogStudio). false = 관리자만, 손님 상품 목록에는 "준비 중" */
export const BLOG_OPEN = false;

/**
 * 사진 포스터를 손님에게 열었는가 (2026-11-21 실제 음식 사진 누끼 + 메뉴 수별 구도, components/photo-poster).
 * false = 관리자만 /create/photo-poster 주소로 (주문서에 입구 없음). 실제 사이트에서 확인한 뒤 어디에 입구를 둘지·크레딧을 정하고 연다.
 */
export const PHOTO_POSTER_OPEN = false;

/** 쿠폰을 손님에게 열었는가 (2026-11-22 사용자 결정 1 ① "다음에 열 상품 = 쿠폰"). 닫으면 주문서 카드가 "업데이트 예정", /create/coupon 은 관리자만 */
export const COUPON_OPEN = false;

export type TextAmount = "full" | "few" | "three";
export type ProductRule = {
  id: string;
  name: string;
  built: boolean;
  /** full = 포스터처럼 다 · few = 제목 + 가격·혜택 한 줄 · three = 제목 + 가격 + 전화 */
  text: TextAmount;
  /** 그림 아래 덧붙는 행동 한 줄 (스토리) */
  action?: boolean;
  /** 업종마다 주인공 (없으면 상황 표를 따름) */
  hero?: Partial<Record<IndustryId, string>>;
  required?: string[];
  aspects?: string[];
  renders?: 2 | 4;
  notes: string[];
};

export const PRODUCT_RULES: readonly ProductRule[] = [
  { id: "a2", name: "포스터", built: true, text: "full", notes: ["기준 — 상황 표 그대로"] },
  { id: "sns", name: "인스타 피드 1:1", built: true, text: "few", aspects: ["1:1"], notes: ["게시글 본문 + 해시태그도 같이 (아직)", "한 장 + 2~3장 넘겨 보기 (아직)"] },
  { id: "sns45", name: "인스타 피드 4:5", built: true, text: "few", aspects: ["4:5"], notes: ["2026-11-22 추가 (실제 매장 피드는 4:5 가 더 많음)", "글 양은 1:1 과 같게"] },
  { id: "story", name: "스토리", built: true, text: "few", action: true, aspects: ["9:16"], notes: ["위아래 버튼 자리 비움"] },
  { id: "web", name: "블로그·웹 배너", built: true, text: "full", aspects: ["16:9"], notes: ["아직 질문 안 함"] },
  {
    id: "xbanner",
    name: "X배너",
    built: false,
    text: "full",
    required: ["가게 이름", "전화번호", "가격·혜택", "위치·방향 (1층이 아닐 때만)"],
    hero: { food: "메뉴 사진", cafe: "메뉴 사진", skin: "가격·혜택 숫자", hair: "모델 사진" },
    notes: ["먼저 몇 층인지 묻고 1층이면 위치 칸 없음"],
  },
  { id: "banner", name: "현수막", built: false, text: "three", aspects: ["2:1", "3:1", "5:1", "7:1"], notes: ["사진은 한쪽 끝에 작게", "크기는 비율만 (인쇄소가 맞춤)"] },
  {
    id: "menu",
    name: "메뉴판",
    built: false,
    text: "full",
    renders: 2,
    aspects: ["A4 세로", "A3 세로", "벽 가로", "테이블 A5"],
    hero: { food: "글 목록만 (차림표)", cafe: "분류별 글 목록 + 시그니처 사진 1" },
    notes: ["메뉴 줄마다 분류 · 한 줄 설명", "한 면 20개, 넘치면 앞뒷면", "AI 가 통째로 그리고 글자 검사"],
  },
];

export function productRule(sizeId: string | undefined): ProductRule | undefined {
  return PRODUCT_RULES.find((r) => r.id === sizeId);
}

/** 스토리 행동 한 줄: 음식점·카페는 메뉴, 나머지는 예약 (지어낸 사실이 아닌 안내 글) */
export function actionLine(industry: IndustryId | ""): string {
  return industry === "food" || industry === "cafe" ? "자세한 메뉴는 프로필 링크" : "예약은 프로필 링크에서";
}

/**
 * 밑그림 글을 종류에 맞게 줄인다. few = 머리글·특징 줄을 빼고 제목 + 가격(없으면 사장님이 적은 첫 줄 하나)만.
 * full 은 그대로. 사장님이 적은 다른 줄은 그림에서 빠지고 (피드는) 게시글 본문으로 간다.
 */
export function fitDraft(sizeId: string | undefined, draft: DraftInput, industry: IndustryId | ""): DraftInput {
  const rule = productRule(sizeId);
  if (!rule || rule.text !== "few") return draft;
  const first = draft.points.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  const one = draft.price ? "" : first;
  const lines = [one, rule.action ? actionLine(industry) : ""].filter(Boolean);
  return { ...draft, label: "", points: lines.join("\n"), was: draft.price ? draft.was : "" };
}
