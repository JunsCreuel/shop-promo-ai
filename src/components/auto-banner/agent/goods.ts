import type { IndustryId } from "../brief";

/**
 * 입력창 "상품" 칩에서 고르는 것 (P-019, 상품 목록·순서·이름은 예전 주문서 BriefForm GOODS 그대로 — 2026-11-21 사용자 상품 목록).
 * thumb = 우리 결과물 견본 그림 (가짜 가게, public/create). 업종을 고르면 그 업종 그림, 업종 전 · 개인은 음식점·카페 그림.
 * soon = 닫힌 상품 (productRules 로 관리자에게만 열림). 블로그 사진 · 메뉴판 · 쿠폰 · 카드뉴스는 고르면 그 화면으로 간다 (AutoCreate onSize).
 */
export type ChatGood = {
  id: string;
  name: string;
  spec: string;
  thumb: string;
  thumbFor?: Partial<Record<IndustryId, string>>;
  /** 이 업종을 고르면 숨김 */
  hideFor?: readonly IndustryId[];
  soon?: boolean;
};

export const CHAT_GOODS: readonly ChatGood[] = [
  // 2026-11-25 컨설팅 P0-4: 바로 받는 파일은 화면용 크기라 실제 비율만
  { id: "a2", name: "포스터", spec: "세로 3:4", thumb: "/create/looks/food/bleed.webp", thumbFor: { food: "/create/looks/food/darktable.webp", cafe: "/create/looks/cafe/studio.webp", fitness: "/create/looks/fitness/promolist.webp" } },
  { id: "a4", name: "전단지", spec: "A4 · 210 × 297mm", thumb: "/create/situations/cafe-order.webp", thumbFor: { food: "/create/situations/food-sale.webp", cafe: "/create/situations/cafe-order.webp", fitness: "/create/looks/fitness/promoband.webp" } },
  { id: "web", name: "웹 광고배너", spec: "가로 16:9", thumb: "/create/goods/web-cafe.webp", thumbFor: { food: "/create/goods/web-food.webp", cafe: "/create/goods/web-cafe.webp", fitness: "/create/goods/web-fitness.webp" } },
  { id: "sns", name: "인스타 피드", spec: "1:1 · 4:5", thumb: "/create/goods/sns-food.webp", thumbFor: { food: "/create/goods/sns-food.webp", cafe: "/create/goods/sns-cafe.webp", fitness: "/create/goods/sns-fitness.webp" } },
  { id: "blogphoto", name: "블로그 사진", spec: "정보성 글 · 사진 3~6장", thumb: "/create/goods/blogphoto-latte.webp", thumbFor: { food: "/create/goods/blogphoto-food-stew.webp", fitness: "/create/goods/blogphoto-fitness-dumbbell.webp" } },
  // 메뉴판은 음식점 차림표 · 카페 메뉴판만 (2026-11-24 사용자 "헬스는 메뉴판 칸 숨겨줘")
  { id: "menu", name: "메뉴판", spec: "음식점 · 카페", thumb: "/create/goods/menu-food.webp", thumbFor: { cafe: "/create/goods/menu-cafe.webp" }, hideFor: ["fitness"], soon: true },
  { id: "coupon", name: "쿠폰", spec: "스탬프 카드 · 할인권", thumb: "/create/goods/coupon-stamp.webp", thumbFor: { food: "/create/goods/coupon-food.webp", cafe: "/create/goods/coupon-cafe.webp", fitness: "/create/goods/coupon-fitness.webp" }, soon: true },
  { id: "cards", name: "카드뉴스", spec: "한 세트 5~8장", thumb: "/create/goods/cards-chicken.webp", soon: true },
  { id: "detail", name: "상세페이지", spec: "쇼핑몰 상품 상세", thumb: "", soon: true },
];

/** 개인 탭의 만들 것 (2026-11-24 사용자 "개인일 때는 블로그 포스팅 사진, 웹 배너, 온라인 홍보물 이렇게 3개 카테고리만") — 그림·값은 같은 상품, 이름만 개인에 맞게 */
export const PERSONAL_GOODS: readonly { id: string; name: string; spec: string }[] = [
  { id: "blogphoto", name: "블로그 포스팅 사진", spec: "정보성 글 · 사진 3~6장" },
  { id: "web", name: "웹 배너", spec: "가로 16:9" },
  { id: "sns", name: "온라인 홍보물", spec: "SNS 피드 1:1 · 4:5" },
];
export const PERSONAL_SIZES: readonly string[] = ["blogphoto", "web", "sns", "sns45"];

export function goodThumb(g: ChatGood, industry: IndustryId | ""): string {
  return (industry && g.thumbFor?.[industry]) || g.thumb;
}

/** 칩에 보일 이름 (인스타 피드 비율은 칩이 좁아 판 안에서만) */
export function goodLabel(size: string, personal: boolean): string {
  const id = size === "sns45" ? "sns" : size;
  const g = CHAT_GOODS.find((x) => x.id === id) ?? CHAT_GOODS[0];
  return (personal && PERSONAL_GOODS.find((x) => x.id === id)?.name) || g.name;
}
