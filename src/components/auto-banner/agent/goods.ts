import type { IndustryId } from "../brief";
import { OPEN_INDUSTRIES } from "../situations";
import { cleanSample } from "./sampleCopy";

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
  /** 견본에 칭찬 줄이 있을 때 바꿔 낄 같은 업종의 깨끗한 그림 (대표 결정 ①, sampleCopy.ts). default = 업종 전 · 개인 */
  cleanFor?: Partial<Record<IndustryId | "default", string>>;
  /** 맞는 그림이 없을 때 보이는 비율 칸 (Tailwind aspect) */
  aspect: string;
  /** 견본이 업종과 상관없음 (온라인 판매자 웹배너) — 개인 탭에도 보임 */
  anyIndustry?: true;
  /** 이 업종을 고르면 숨김 */
  hideFor?: readonly IndustryId[];
  soon?: boolean;
};

export const CHAT_GOODS: readonly ChatGood[] = [
  // 2026-11-25 컨설팅 P0-4: 바로 받는 파일은 화면용 크기라 실제 비율만
  {
    id: "a2",
    name: "포스터",
    spec: "세로 3:4",
    thumb: "/create/looks/food/bleed.webp",
    thumbFor: {
      food: "/create/looks/food/darktable.webp",
      cafe: "/create/looks/cafe/studio.webp",
      fitness: "/create/looks/fitness/promolist.webp",
      skin: "/create/looks/skin/estcard.webp",
      clinic: "/create/looks/clinic/medface.webp",
    },
    cleanFor: {
      default: "/create/looks/food/darktable.webp",
      food: "/create/looks/food/darktable.webp",
      cafe: "/create/looks/cafe/riso.webp",
    },
    aspect: "aspect-[3/4]",
  },
  {
    id: "a4",
    name: "전단지",
    spec: "A4 · 210 × 297mm",
    thumb: "/create/situations/cafe-order.webp",
    thumbFor: {
      food: "/create/situations/food-sale.webp",
      cafe: "/create/situations/cafe-order.webp",
      fitness: "/create/looks/fitness/promoband.webp",
      skin: "/create/looks/skin/estprice.webp",
    },
    cleanFor: { food: "/create/looks/food/retro.webp" },
    hideFor: ["clinic"],
    aspect: "aspect-[210/297]",
  },
  // 웹배너 = 온라인 판매자 · 이벤트 견본 (P-027 포스터 디자인팀 30b8ca4, 예전 헬스 웹배너 견본 대신 — 대표 "웹배너는 이벤트, 온라인 사업자, 쇼핑몰 광고")
  {
    id: "web",
    name: "웹 광고배너",
    spec: "가로 16:9",
    thumb: "/create/web/motif-wbmotif.webp",
    hideFor: ["clinic"],
    aspect: "aspect-video",
    anyIndustry: true,
  },
  {
    id: "sns",
    name: "인스타 피드",
    spec: "1:1 · 4:5",
    thumb: "/create/goods/sns-food.webp",
    thumbFor: {
      food: "/create/goods/sns-food.webp",
      cafe: "/create/goods/sns-cafe.webp",
      fitness: "/create/goods/sns-fitness.webp",
    },
    aspect: "aspect-square",
  },
  // 블로그 사진은 준비 중 (2026-11-28 대표 "블로그 포스팅은 추후 업데이팅, 블로그 글 자동작성부터 사진 자동생성까지 한 번에 묶어서") — /create/blog 화면은 그대로, 입구만 닫음
  {
    id: "blogphoto",
    name: "블로그 사진",
    spec: "정보성 글 · 사진 3~6장",
    thumb: "/create/goods/blogphoto-latte.webp",
    thumbFor: {
      food: "/create/goods/blogphoto-food-stew.webp",
      fitness: "/create/goods/blogphoto-fitness-dumbbell.webp",
    },
    aspect: "aspect-[4/3]",
    soon: true,
  },
  // 메뉴판은 음식점 차림표 · 카페 메뉴판만 (2026-11-24 사용자 "헬스는 메뉴판 칸 숨겨줘")
  {
    id: "menu",
    name: "메뉴판",
    spec: "음식점 · 카페",
    thumb: "/create/goods/menu-food.webp",
    thumbFor: { cafe: "/create/goods/menu-cafe.webp" },
    hideFor: ["fitness", "skin", "clinic"],
    aspect: "aspect-[3/4]",
    soon: true,
  },
  {
    id: "coupon",
    name: "쿠폰",
    spec: "스탬프 카드 · 할인권",
    thumb: "/create/goods/coupon-stamp.webp",
    thumbFor: {
      food: "/create/goods/coupon-food.webp",
      cafe: "/create/goods/coupon-cafe.webp",
      fitness: "/create/goods/coupon-fitness.webp",
    },
    hideFor: ["clinic"],
    aspect: "aspect-[9/5]",
    soon: true,
  },
  // 카드뉴스 (2026-11-28 대표 "카드뉴스랑 같은 거야, 하나로 합쳐 줘" → 2026-12-01 대표 "카드뉴스가 더 맞아", 정보성 매거진 묶음), id cards · /create/cards 그대로. 관리자만 열림 (CARDS_OPEN)
  {
    id: "cards",
    name: "카드뉴스",
    spec: "1:1 · 4:5 카드 여러 장",
    thumb: "/create/goods/cards-chicken.webp",
    aspect: "aspect-square",
    soon: true,
  },
  {
    id: "detail",
    name: "상세페이지",
    spec: "쇼핑몰 상품 상세",
    thumb: "",
    aspect: "aspect-[3/5]",
    soon: true,
  },
];

/**
 * 개인 탭의 만들 것 (2026-11-24 사용자 "개인일 때는 블로그 포스팅 사진, 웹 배너, 온라인 홍보물 이렇게 3개 카테고리만") — 그림·값은 같은 상품, 이름만 개인에 맞게.
 * 블로그 포스팅 사진 · 카드뉴스는 준비 중 (2026-11-28 대표) — 목록 아래 "준비 중인 상품" 줄에 이름만.
 */
export const PERSONAL_GOODS: readonly { id: string; name: string; spec: string }[] = [
  { id: "blogphoto", name: "블로그 포스팅 사진", spec: "정보성 글 · 사진 3~6장" },
  { id: "web", name: "웹 배너", spec: "가로 16:9" },
  { id: "sns", name: "온라인 홍보물", spec: "SNS 피드 1:1 · 4:5" },
  { id: "cards", name: "카드뉴스", spec: "1:1 · 4:5 카드 여러 장" },
];
export const PERSONAL_SIZES: readonly string[] = ["blogphoto", "web", "sns", "sns45"];

/** 그 업종에서 고를 수 없는 상품인가 (2026-12-04 병원: 안내문만 — 포스터 · 인스타 피드. 웹배너 이벤트 · 쿠폰은 할인 행사라 의료광고에 맞지 않고, 전단지는 예전 엔진) */
export const goodHidden = (id: string, industry: IndustryId | "") =>
  Boolean(industry && CHAT_GOODS.find((g) => g.id === id)?.hideFor?.includes(industry));

/** 상품 칸 견본: 그 업종 그림 → 칭찬 줄이 있으면 같은 업종의 깨끗한 그림 → 그것도 없으면 "" (비율 칸만) */
export function goodThumb(g: ChatGood, industry: IndustryId | "", personal = false): string {
  // 개인 탭 = 업종 견본(음식점 · 카페 · 헬스)과 관계없음 → 비움 (P-028 2026-12-01 대표 "개인으로 바꾸고 들어갔을 때 관계없는 레퍼런스들은 일단 다 빼"), 업종과 상관없는 견본만
  if (personal && !g.anyIndustry) return "";
  const first = (industry && g.thumbFor?.[industry]) || g.thumb;
  if (cleanSample(first)) return first;
  const alt = g.cleanFor?.[industry || "default"];
  return alt && cleanSample(alt) ? alt : "";
}

/**
 * 만들기 첫 화면 상품 아이콘 한 줄 (P-020 A, 대표 문서 1 "포스터 · 전단지 · 웹배너 · 인스타 피드 · 블로그 사진 다섯 개"). 개인 탭은 PERSONAL_GOODS 순서.
 * 카드뉴스는 열린 사람에게만 보인다 (CreateChat rowGoods). 메뉴판 · 쿠폰 같은 나머지 상품은 입력창 "상품" 칩의 목록에서 그대로 고른다.
 */
export const STARTER_GOODS: readonly string[] = ["a2", "a4", "web", "sns", "cards", "blogphoto"];

/** industry 없음 = 업종과 상관없는 견본 (온라인 판매자 웹배너) — 개인 탭에도 보임 */
type Preview = { src: string; industry?: IndustryId };
/**
 * 상품 아이콘 미리보기 (P-020 A, 대표 문서 2 "아이콘에 올리면 업종별 실제 결과물 3장"): 지금 있는 우리 결과물(가짜 가게) 중 칭찬 줄 없는 것만, 새로 그리지 않음 (그림 0장).
 * 2026-11-28 디자인·UX팀이 public/create 그림을 모두 열어 봄 — 칭찬 줄이 있는 것은 sampleCopy.ts PRAISE_SAMPLES 에 적고 여기 넣지 않는다.
 * 포스터는 업종마다 3장. 깨끗한 웹배너(16:9)는 헬스 한 장, 인스타 피드는 두 장뿐이라 그만큼만 보인다. 깨끗한 그림이 생기면 이 표에 한 줄.
 */
const PREVIEWS: Readonly<Record<string, readonly Preview[]>> = {
  // 포스터는 업종마다 3장 (P-021, 2026-11-29 포스터 디자인팀 새 견본 24장 2a9fd8f — 디자인·UX팀이 열어 보고 고름, 칭찬 줄 없음)
  a2: [
    { src: "/create/looks/food/darktable.webp", industry: "food" },
    { src: "/create/looks/food/bleed.webp", industry: "food" },
    { src: "/create/looks/food/callout.webp", industry: "food" },
    { src: "/create/looks/cafe/bleed.webp", industry: "cafe" },
    { src: "/create/looks/cafe/macro.webp", industry: "cafe" },
    { src: "/create/looks/cafe/studio.webp", industry: "cafe" },
    { src: "/create/looks/fitness/promolist.webp", industry: "fitness" },
    { src: "/create/looks/fitness/bleed.webp", industry: "fitness" },
    { src: "/create/looks/fitness/triptych.webp", industry: "fitness" },
    { src: "/create/looks/skin/estcard.webp", industry: "skin" },
    { src: "/create/looks/skin/estcare.webp", industry: "skin" },
    { src: "/create/looks/skin/estface.webp", industry: "skin" },
    { src: "/create/looks/clinic/medface.webp", industry: "clinic" },
    { src: "/create/looks/clinic/medframe.webp", industry: "clinic" },
    { src: "/create/looks/clinic/medchart.webp", industry: "clinic" },
    { src: "/create/looks/clinic/medmodel.webp", industry: "clinic" },
    { src: "/create/looks/clinic/medgrid.webp", industry: "clinic" },
    { src: "/create/looks/clinic/mednotice.webp", industry: "clinic" },
  ],
  a4: [
    // 음식점 전단지 = 점심 특선 짜장면 + 탕수육 (예전 신메뉴 해물 순두부찌개 그림은 "새로 나왔어요" 문장이 있어 뺌, P-026)
    { src: "/create/looks/food/retro.webp", industry: "food" },
    { src: "/create/situations/cafe-order.webp", industry: "cafe" },
    { src: "/create/looks/fitness/promoband.webp", industry: "fitness" },
    { src: "/create/looks/skin/estprice.webp", industry: "skin" },
  ],
  // 웹배너 = 온라인 판매자 · 이벤트 견본, 새 틀이 앞 (P-028 F 포스터 디자인팀 f3e41b0): 문양 바탕 · 사진 + 붓글씨 · 할인 크게(21:9 — 미리보기는 그림 비율 그대로)
  web: [
    { src: "/create/web/motif-wbmotif.webp" },
    { src: "/create/web/photo-wbphoto.webp" },
    { src: "/create/web/sale-wbsale-21x9.webp" },
  ],
  sns: [
    { src: "/create/goods/cards-chicken.webp", industry: "food" },
    { src: "/create/goods/sns-cafe.webp", industry: "cafe" },
  ],
};

/** 미리보기 그림: 고른 업종 그림이 앞, 업종을 모르면 음식점 · 카페 · 헬스가 고루 섞이게. 칭찬 줄 있는 그림은 거름 */
export function goodPreviews(
  id: string,
  industry: IndustryId | "",
  n = 3,
  personal = false,
): string[] {
  const list = (PREVIEWS[id === "sns45" ? "sns" : id] ?? []).filter((x) => cleanSample(x.src));
  // 업종과 상관없는 견본(웹배너)은 그대로 — 개인 탭은 이것만 (P-028 2026-12-01 대표 "개인으로 바꾸고 들어갔을 때 관계없는 레퍼런스들은 일단 다 빼")
  const free = list.filter((x) => !x.industry);
  if (personal || free.length === list.length) return free.slice(0, n).map((x) => x.src);
  const mine = list.filter((x) => x.industry === industry);
  const ordered = mine.length
    ? [...mine, ...list.filter((x) => x.industry !== industry)]
    : roundRobin(list);
  return ordered.slice(0, n).map((x) => x.src);
}

function roundRobin(list: readonly Preview[]): Preview[] {
  const groups = [...OPEN_INDUSTRIES].map((k) => list.filter((x) => x.industry === k));
  const out: Preview[] = [];
  for (let i = 0; out.length < list.length; i++) for (const g of groups) if (g[i]) out.push(g[i]);
  return out;
}

/** 칩에 보일 이름 (인스타 피드 비율은 칩이 좁아 판 안에서만) */
export function goodLabel(size: string, personal: boolean): string {
  const id = size === "sns45" ? "sns" : size;
  const g = CHAT_GOODS.find((x) => x.id === id) ?? CHAT_GOODS[0];
  return (personal && PERSONAL_GOODS.find((x) => x.id === id)?.name) || g.name;
}
