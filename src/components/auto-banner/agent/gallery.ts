import type { IndustryId } from "../brief";
import { INDUSTRY_LOOK_REFS, lookChoices, lookImage, type CustomerLook } from "../fullEngine";
import { OPEN_INDUSTRIES, situationById } from "../situations";
import { webEventById } from "../webEvents";
import { cleanSample } from "./sampleCopy";

/**
 * 디자인 갤러리 (P-028 E, 2026-12-01 대표가 Genspark Design 갤러리를 보이며 "이런 식으로 세분화되어져 있잖아").
 * 짜임만 옮김 (그쪽 문구 · 그림은 옮기지 않음): 위 갈래 탭 → 큰 카드 (그림 + 작은 갈래 이름 + 쓰임 제목). 카드에 기법 이름은 쓰지 않는다.
 * 우리 갈래 = 내 디자인 · 추천 · 만드는 상품(포스터 · 전단지 · 웹배너 · 인스타 피드). 우리가 안 하는 갈래(웹사이트 · 비디오)는 없음.
 * 견본 그림 = 우리 결과물(가짜 가게) 가운데 칭찬 줄 · 문장이 없는 것만 (sampleCopy cleanSample). 그림마다 업종 · 상황을 붙여 쓰임 제목을 만든다.
 * 웹배너 견본은 포스터 디자인팀 시험 그림이 오면 WEB_SAMPLES 에 이벤트 id 와 함께 한 줄씩.
 */
export type GalleryGoods = "a2" | "a4" | "web" | "sns";
export type GalleryCard = {
  src: string;
  goods: GalleryGoods;
  /** 고르면 그 디자인(기법) — 없으면 상품 · 홍보만 (전단지 = 예전 엔진이라 기법 없음) */
  look?: CustomerLook;
  industry?: IndustryId;
  /** 가게 상황 id 또는 웹배너 이벤트 id */
  situation: string;
  /** 그림 비율이 상품 기본과 다를 때 (인스타 피드 기본 1:1 → 세로 4:5 견본, 웹배너 기본 16:9 → 21:9 견본 · 배달앱 1280×560 = 16:7) */
  ratio?: "4:5" | "21:9" | "16:7";
};
export type GalleryTab = "mine" | "rec" | GalleryGoods;

export const GOODS_TAB_NAME: Readonly<Record<GalleryGoods, string>> = {
  a2: "포스터",
  a4: "전단지",
  web: "웹배너",
  sns: "인스타 피드",
};
const INDUSTRY_SHORT: Partial<Record<IndustryId, string>> = {
  food: "음식점",
  cafe: "카페",
  fitness: "헬스",
  skin: "에스테틱",
  clinic: "병원",
};

/**
 * 포스터 견본의 상황 (그림 속 글을 보고 붙임, 2026-12-01 디자인·UX팀 — 그림 AI 0장). 키 = "업종/기법" (public/create/looks/{업종}/{기법}.webp).
 * 깨끗한 견본(칭찬 줄 · 문장 없음)은 모두 여기 있어야 한다 (gallery.test 가 봄) — 새 견본을 넣으면 한 줄 더한다.
 */
export const POSTER_SITUATION: Readonly<Record<string, string>> = {
  "food/retro": "food-lunch", // 점심 특선·세트 짜장면 + 탕수육
  "food/annotate": "food-delivery", // 후라이드 치킨 · 포장 주문
  "food/bleed": "food-season", // 시즌 한정 굴국밥
  "food/block": "food-sale", // 신메뉴 할인 제육 덮밥
  "food/darktable": "food-lunch", // 점심 특선 고등어 구이 정식
  "food/brushv": "food-new", // 신메뉴 출시 보리비빔밥
  "food/minimal": "food-new", // 신메뉴 출시 들깨 칼국수
  "food/glyph": "food-open", // 오픈 안내 냄비 우동
  "food/callout": "food-new", // 신메뉴 출시 치즈 돈가스
  "food/diner": "food-new", // 신메뉴 출시 더블 치즈버거
  "cafe/studio": "cafe-new", // 신메뉴·시즌 음료 밤 라떼
  "cafe/arch": "cafe-order", // 케이크 예약 크리스마스 케이크
  "cafe/sticker": "cafe-stamp", // 스탬프 적립
  "cafe/bleed": "cafe-goods", // 원두 판매 에티오피아 원두
  "cafe/block": "cafe-sale", // 할인·1+1 아메리카노
  "cafe/riso": "cafe-new", // 시즌 이벤트 딸기 크림 라떼
  "cafe/minimal": "cafe-new", // 신메뉴·시즌 음료 흑임자 라떼
  "cafe/macro": "cafe-limited", // 한정 디저트 버터 크루아상
  "cafe/callout": "cafe-limited", // 한정 디저트 딸기 생크림 케이크
  "cafe/serif": "cafe-limited", // 한정 디저트 얼그레이 케이크
  "fitness/infopanel": "fitness-membership", // 새해 회원권 안내
  "fitness/promolist": "fitness-membership", // 회원권 할인
  "fitness/promoband": "fitness-membership", // 새해 회원권 3개월
  "fitness/bleed": "fitness-membership", // 3개월 회원권
  "fitness/block": "fitness-membership", // 6개월 회원권
  "fitness/bodycrop": "fitness-class", // 신규 수업 개설 스피닝
  "fitness/mono": "fitness-challenge", // 30일 출석 챌린지
  "fitness/triptych": "fitness-trial", // PT 체험 1회
  "skin/estcard": "skin-welcome", // 첫 방문 관리 · 가격 셋
  "skin/estface": "skin-season", // 겨울 수분 관리
  "skin/estprice": "skin-price", // 관리 가격표
  "skin/estcare": "skin-new", // 아로마 얼굴 관리
  "skin/eststill": "skin-anniversary", // 크리스마스 이벤트
  "skin/estquiet": "skin-holiday", // 12월 휴무 안내
  "clinic/mednotice": "clinic-holiday", // 12월 휴진 안내
  "clinic/medgrid": "clinic-hours", // 겨울 진료 시간
  "clinic/medface": "clinic-treatment", // 피부과 초음파 리프팅
  "clinic/medframe": "clinic-treatment", // 피부과 레이저 토닝
  "clinic/medchart": "clinic-treatment", // 정형외과 무릎 관절 진료
  "clinic/medmodel": "clinic-treatment", // 치과 임플란트
};

/**
 * 포스터 밖 상품 견본 (전단지 칸 그림 · 인스타 피드) — 전단지는 기법이 없어 고르면 상품 · 홍보만.
 * 업종이 없는 견본 = 온라인 판매자용 (포스터 디자인팀 0b54bb8, 가짜 가게 · 이벤트 표 webEvents): 개인 탭 · 업종을 안 고른 가게 탭에 보임, 쓰임 제목 = 이벤트 이름.
 */
const OTHER_SAMPLES: readonly GalleryCard[] = [
  {
    src: "/create/situations/cafe-order.webp",
    goods: "a4",
    industry: "cafe",
    situation: "cafe-order",
  },
  { src: "/create/looks/food/retro.webp", goods: "a4", industry: "food", situation: "food-lunch" },
  {
    src: "/create/looks/fitness/promoband.webp",
    goods: "a4",
    industry: "fitness",
    situation: "fitness-membership",
  },
  { src: "/create/goods/sns-cafe.webp", goods: "sns", industry: "cafe", situation: "cafe-new" },
  {
    src: "/create/online/sale-block.webp",
    goods: "sns",
    look: "block",
    situation: "web-sale",
    ratio: "4:5",
  },
  {
    src: "/create/online/new-minimal.webp",
    goods: "sns",
    look: "minimal",
    situation: "web-new",
    ratio: "4:5",
  },
  {
    src: "/create/online/attend-minimal.webp",
    goods: "sns",
    look: "minimal",
    situation: "web-attend",
  },
];
/**
 * 웹배너 견본 (포스터 디자인팀 30b8ca4, 가짜 가게 · 이벤트 표 webEvents · 칭찬 줄 · 문장 없음 확인). 업종 없음 → 개인 탭에도 보임.
 * 21:9 견본은 21:9 로 그리는 올릴 곳(배달앱 가게 배너 · 카카오 · 쇼핑몰 PC 메인)을 고르면, 16:9 견본은 그 밖의 곳에서 (올릴 곳을 안 골랐으면 모두 — 16:9 가 먼저).
 */
const WEB_SAMPLES: readonly GalleryCard[] = [
  // P-028 F 새 틀 (포스터 디자인팀 f3e41b0 · e09915b, 시험 8장 통과): 앞에 — 문양 · 사진 + 붓글씨 · 원형 사진 · 할인 크게 · 기획전 띠 · 배달앱 띠
  { src: "/create/web/motif-wbmotif.webp", goods: "web", look: "wbmotif", situation: "web-new" },
  { src: "/create/web/photo-wbphoto.webp", goods: "web", look: "wbphoto", situation: "web-new" },
  {
    src: "/create/web/circle-wbcircle.webp",
    goods: "web",
    look: "wbcircle",
    situation: "web-sale",
  },
  {
    src: "/create/web/sale-wbsale-21x9.webp",
    goods: "web",
    look: "wbsale",
    situation: "web-sale",
    ratio: "21:9",
  },
  {
    src: "/create/web/week-wbweek-21x9.webp",
    goods: "web",
    look: "wbweek",
    situation: "web-sale",
    ratio: "21:9",
  },
  {
    src: "/create/web/deliver-wbdeliver.webp",
    goods: "web",
    look: "wbdeliver",
    situation: "web-sale",
    ratio: "16:7",
  },
  // P-032 ① (2026-12-01 팀장): 3D 혜택 물건 견본(쇼핑백 · 쿠폰 · 동전 · 리본 — 예전 sale-wbcenter-craft · coupon-wbsplit · point-wbcenter · coupon-wbcenter-21x9)은
  // 목록에서 빼고 P-030 실사 통과본으로 (원본 docs/presentation/flow-history/2026-12-01-web-banner/P30-*-pass.jpg, 가게 이름은 모두 가짜). 예전 파일은 지우지 않음.
  // 1:1 · 4:5 통과본(P30-6 · P30-7)은 아직 그 크기로 올릴 곳이 없어 넣지 않음
  {
    src: "/create/web/sale-wbside-beauty.webp",
    goods: "web",
    look: "wbside",
    situation: "web-sale",
  },
  {
    src: "/create/web/new-wbsplit-fashion.webp",
    goods: "web",
    look: "wbsplit",
    situation: "web-new",
  },
  {
    src: "/create/web/coupon-wbcenter-food.webp",
    goods: "web",
    look: "wbcenter",
    situation: "web-coupon",
  },
  {
    src: "/create/web/1plus1-wbsale-cafe.webp",
    goods: "web",
    look: "wbsale",
    situation: "web-1plus1",
  },
  { src: "/create/web/brand-wbsplit.webp", goods: "web", look: "wbsplit", situation: "web-brand" },
  {
    src: "/create/web/point-wbcenter-21x9-living.webp",
    goods: "web",
    look: "wbcenter",
    situation: "web-point",
    ratio: "21:9",
  },
  // 양쪽 글 + 가운데 상품 (P-032 ②): 상품 사진이 있을 때 맞는 틀이라 맨 뒤 (사진이 있으면 "알아서" 순서가 앞으로 당김)
  {
    src: "/create/web/new-wbbridge-cafe.webp",
    goods: "web",
    look: "wbbridge",
    situation: "web-new",
  },
  {
    src: "/create/web/brand-wbbridge-living.webp",
    goods: "web",
    look: "wbbridge",
    situation: "web-brand",
  },
  // new-wbbridge-beauty.webp(시험 B3)는 뺌: 넣은 글에 없는 "세럼"이 들어간 그림 — 6966db2 부터 글자 검사에서 떨어짐, 견본은 "적은 그대로"여야 함
];

function posterCards(): GalleryCard[] {
  const out: GalleryCard[] = [];
  for (const industry of OPEN_INDUSTRIES)
    for (const look of INDUSTRY_LOOK_REFS[industry] ?? []) {
      const src = lookImage(look, industry);
      const situation = POSTER_SITUATION[`${industry}/${look}`];
      if (src && situation && cleanSample(src))
        out.push({ src, goods: "a2", look, industry, situation });
    }
  return out;
}
export const GALLERY: readonly GalleryCard[] = [
  ...posterCards(),
  ...OTHER_SAMPLES,
  ...WEB_SAMPLES,
].filter((c) => cleanSample(c.src));

/** 카드 쓰임 제목: 가게 = "상황 · 업종" ("점심 특선·세트 · 음식점"), 웹배너 = 이벤트 이름 */
export function cardTitle(c: Pick<GalleryCard, "situation" | "industry">): string {
  const ev = webEventById(c.situation);
  if (ev) return ev.label;
  const s = situationById(c.situation);
  return [s?.label, c.industry ? INDUSTRY_SHORT[c.industry] : ""].filter(Boolean).join(" · ");
}

/** 상품 id → 갤러리 갈래 (인스타 4:5 도 인스타 피드) */
export function goodsTab(size: string): GalleryGoods | null {
  if (size === "sns45") return "sns";
  return (["a2", "a4", "web", "sns"] as const).find((g) => g === size) ?? null;
}

/** 위 갈래 탭: 내 디자인(있으면) · 추천 · 고를 수 있는 상품. 개인 탭은 개인 상품만 (웹배너 · 인스타 피드) */
export function galleryTabs(o: {
  personal: boolean;
  mine: boolean;
  locked: (id: GalleryGoods) => boolean;
}): GalleryTab[] {
  const goods: GalleryGoods[] = o.personal ? ["web", "sns"] : ["a2", "a4", "web", "sns"];
  return [
    ...(o.mine ? (["mine"] as const) : []),
    "rec" as const,
    ...goods.filter((g) => !o.locked(g)),
  ];
}

export type GalleryContext = {
  size: string;
  industry: IndustryId | "";
  situation: string;
  personal: boolean;
  /** 그 상품 · 업종에서 고를 수 있는 디자인 (짜임 그림 칸 · 실제 견본 거름). 업종을 안 골랐을 때 견본은 그 견본의 업종으로 거른다 */
  choicesFor: (goods: GalleryGoods, industry: IndustryId | "") => readonly CustomerLook[];
  /** "알아서"로 그릴 디자인 순서 (추천 탭 정렬) */
  autoLooks: readonly CustomerLook[];
  /** 웹배너 올릴 곳이 그리는 비율 (webPlaces draw) — 고르면 그 비율 견본만 */
  webDraw?: "16:9" | "21:9";
};

/**
 * 탭 안 카드: 실제 견본(큰 카드) + 견본이 없는 디자인의 짜임 그림(뒤에 작게).
 * - 업종을 골랐으면 그 업종 견본만 (다른 업종 그림은 "이 업종 = 이 디자인"처럼 보여서, 2026-11-20 사용자), 안 골랐으면 열린 업종 모두.
 * - 개인 탭은 업종 견본(음식점 · 카페 · 헬스)과 관계없어 업종 없는 온라인 판매자 견본만 (P-028 A · E).
 * - 같은 홍보 견본이 먼저, 그다음 "알아서" 순서.
 * - 추천 = 지금 상품에서 같은 홍보 · 알아서 순서 앞 6장 (견본이 4장 안이면 뒤에 짜임 그림).
 */
export function tabCards(
  tab: Exclude<GalleryTab, "mine">,
  c: GalleryContext,
): { cards: GalleryCard[]; sketches: CustomerLook[] } {
  const goods = tab === "rec" ? goodsTab(c.size) : tab;
  if (!goods) return { cards: [], sketches: [] };
  const choices = c.choicesFor(goods, c.industry);
  // 배달앱 16:7 은 21:9 로 그린 뒤 맞춘 것 (webPlaces delivery)
  const drawOf = (x: GalleryCard) => (x.ratio === "21:9" || x.ratio === "16:7" ? "21:9" : "16:9");
  const all = GALLERY.filter(
    (x) =>
      x.goods === goods &&
      // 웹배너 견본은 업종이 없다 (업종 대신 이벤트) — 업종을 고른 가게 탭에서도 거르지 않는다 (P-032 ①)
      (goods === "web" || (c.personal ? !x.industry : !c.industry || x.industry === c.industry)) &&
      (!x.look || c.choicesFor(goods, c.industry || x.industry || "").includes(x.look)) &&
      (goods !== "web" || !c.webDraw || drawOf(x) === c.webDraw),
  );
  const rank = (x: GalleryCard) =>
    (c.situation && x.situation === c.situation ? 0 : 100) +
    (x.look && c.autoLooks.includes(x.look) ? c.autoLooks.indexOf(x.look) : 50);
  const sorted = all
    .map((x, i) => ({ x, i }))
    .sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i)
    .map((v) => v.x);
  if (tab === "rec") {
    const cards = sorted.slice(0, 6);
    // 견본이 4장 안이면 짜임 그림을 뒤에 — "알아서" 순서가 먼저, 견본이 있는 디자인은 빼고
    const shownLooks = new Set(cards.flatMap((x) => (x.look ? [x.look] : [])));
    const sketches =
      cards.length >= 4
        ? []
        : [...new Set([...c.autoLooks.filter((l) => choices.includes(l)), ...choices])].filter(
            (l) => !shownLooks.has(l),
          );
    return { cards, sketches };
  }
  const withImage = new Set(all.flatMap((x) => (x.look ? [x.look] : [])));
  return { cards: sorted, sketches: choices.filter((l) => !withImage.has(l)) };
}

/**
 * 카드를 눌렀을 때 홍보 제안 (P-028 E "업종 · 상황을 아직 안 정했으면 그 카드의 업종 · 상황도 제안 칩으로 — 바로 바꾸지 말고 '이 홍보로 만들까요?' 한 번").
 * 업종이 비었거나, 같은 업종인데 홍보가 비었을 때만. 웹배너 이벤트는 이벤트가 비었을 때.
 */
export function suggestionFor(
  card: GalleryCard,
  now: { industry: IndustryId | ""; situation: string; personal: boolean },
): { industry?: IndustryId; situation: string } | null {
  // 이벤트 id 는 웹배너 주문에만 (개인 탭도 웹배너는 이벤트를 물음). 인스타 피드 온라인 견본은 업종 · 홍보 없이 디자인만 — 피드 주문에 웹배너 이벤트 줄이 붙지 않게
  if (webEventById(card.situation))
    return card.goods === "web" && !now.situation ? { situation: card.situation } : null;
  if (now.personal) return null;
  if (!card.industry || !situationById(card.situation)) return null;
  if (!now.industry || (now.industry === card.industry && !now.situation))
    return { industry: card.industry, situation: card.situation };
  return null;
}

/** 그 상품 · 업종에서 고를 수 있는 디자인 (웹배너는 웹배너 틀 — 부르는 쪽이 webChoices 로 바꿔 넣음) */
export function shopChoices(goods: GalleryGoods, industry: IndustryId | ""): CustomerLook[] {
  return goods === "a4" ? [] : lookChoices(industry, undefined, goods);
}
/** 업종을 아직 안 골랐을 때 고를 수 있는 디자인 = 열린 업종 어디서든 (갤러리 카드에서 고른 음식점 디자인이 "안 고른 것"으로 보이지 않게) */
export function anyChoices(goods: GalleryGoods): CustomerLook[] {
  return [
    ...new Set([
      ...shopChoices(goods, ""),
      ...[...OPEN_INDUSTRIES].flatMap((i) => shopChoices(goods, i)),
    ]),
  ];
}
