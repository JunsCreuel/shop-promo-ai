/**
 * 요금 숫자의 한 곳 — 요금제 화면 · 첫 화면 · 자주 묻는 질문 · 약관이 모두 여기서 읽는다. 요금은 부가세 포함 표기.
 * 크레딧 등급(PLAN_IDS)은 관리자가 주는 등급 · 기능 잠금용이고, 크레딧은 결제를 열 때까지 안쪽 계산 단위로만 쓴다.
 */

export const PLAN_IDS = ["free", "starter", "pro", "ultra"] as const;
export type CreditPlan = (typeof PLAN_IDS)[number];

/** 예전 등급 이름 → 새 등급 (예전에 저장된 credits/{uid}.plan 값) */
const LEGACY_PLANS: Readonly<Record<string, CreditPlan>> = { lite: "starter", standard: "pro" };

export function isPlan(v: unknown): v is CreditPlan {
  return typeof v === "string" && (PLAN_IDS as readonly string[]).includes(v);
}
/** 저장된 등급 값을 읽는다 (예전 이름은 새 이름으로, 모르는 값은 무료 체험) — DB 에서 읽는 곳마다 이걸 거친다 */
export function parsePlan(v: unknown): CreditPlan {
  if (isPlan(v)) return v;
  return typeof v === "string" && Object.hasOwn(LEGACY_PLANS, v) ? LEGACY_PLANS[v] : "free";
}
/** 이 등급으로 읽히는 저장 값 전부 (관리자 통계에서 등급별 손님을 셀 때) */
export function storedPlanIds(plan: CreditPlan): string[] {
  return [plan, ...Object.keys(LEGACY_PLANS).filter((k) => LEGACY_PLANS[k] === plan)];
}

/** 작업별 크레딧 (원가 ÷ 1.45 를 50 단위로 올린 값이 기준이라 어디에 써도 마진 하한을 지킨다) */
export const CREDIT_COST = {
  analyze: 250,
  design: 100,
  image: 100,
  imageSet: 200,
  edit: 150,
  upscale: 100,
  research: 200,
  cards: 200,
  rewrite: 100,
  blog: 200,
  review: 100,
  full: 650,
  fullTrial: 300,
  fullNotice: 350,
  redraw: 150,
  photoCut: 50,
  photoSharp: 50,
  photoStudio: 200,
  blogPhotos: 300,
  blogPhoto: 50,
  menu: 350,
  coupon: 100,
  feed: 200,
} as const;
export type CreditAction = keyof typeof CREDIT_COST;
/** 새 홍보물 쿠폰(처음 4장 · 무료 체험 2장)이 살아 있는 시간 — 나머지 2장을 나중에 받아도 무료가 되게 7일 */
export const FULL_TICKET_MS = 7 * 24 * 60 * 60 * 1000;
/** 블로그 사진 한 번에 무료로 그리는 장수 (처음 사진 + 다시 그리기, credits.ts 쿠폰) */
export const BLOG_PHOTOS_FREE = 6;

/** 작업 1번 원가(원, 어림) — ACTION_COST_WON. 관리자 통계의 예상 원가와 마진 테스트가 같이 쓴다. */
/**
 * 손님에게 나간 그림 한 장의 원가: (렌더 + 글자 읽기 약 10원) × 평균 시도 1.45번 (글자 검사에 걸리면 다시 그림).
 * 렌더 93원 = GPT Image 2.5 Flare 기준 ($0.064). fullRender IMAGE_ENGINE 을 바꾸면 이 값도 바꾼다.
 */
export const RENDER_WON = 93;
export const TEXT_READ_WON = 10;
export const RENDER_TRIES = 1.45;
/** 손님에게 간 그림 한 장 (다시 그리기·글자 읽기 포함) = 149원 */
export const DELIVERED_WON = Math.round((RENDER_WON + TEXT_READ_WON) * RENDER_TRIES);
const DELIVERED = DELIVERED_WON;
/** 사진 먼저: 새 홍보물 한 건에 글자 없는 사진 2장 (글자 읽기 없음) */
export const PHOTO_SET_WON = 2 * RENDER_WON;
export const ACTION_COST_WON: Readonly<Record<CreditAction | "fill", number>> = {
  fill: 20,
  analyze: 70,
  design: 30,
  image: 100,
  imageSet: 250,
  edit: 30,
  upscale: 59,
  research: 150,
  cards: 70,
  rewrite: 15,
  blog: 110,
  review: 45,
  full: 70 + 4 * DELIVERED + PHOTO_SET_WON,
  fullTrial: 70 + 2 * DELIVERED,
  fullNotice: 70 + 2 * DELIVERED,
  redraw: DELIVERED,
  photoCut: 25,
  photoSharp: 59,
  photoStudio: RENDER_WON,
  blogPhotos: 25 + 6 * 60,
  blogPhoto: 60,
  menu: 2 * DELIVERED + 30,
  coupon: 0,
  feed: 70 + DELIVERED,
};

/** 크레딧 숫자 표시 (4000 → 4,000) */
export function fmtCredits(n: number): string {
  return n.toLocaleString("ko-KR");
}
export function fmtWon(n: number): string {
  return n.toLocaleString("ko-KR");
}

/** 카드뉴스 한 세트: 글 + 표지 사진 200, 내용 장(표지·마무리 뺀 장)마다 AI 사진 100 */
export function cardsCost(count: number): number {
  return CREDIT_COST.cards + CREDIT_COST.image * Math.max(0, count - 2);
}

/** 한 달 꾸러미 (크레딧을 이만큼 쓰면 나오는 양). trial = 무료 체험 2장 · promos = 새 홍보물(4장 중 고르기) · edits = 한 장 다시 그리기 */
export type Bundle = { cards: number; promos: number; edits: number; trial?: number };
export function bundleCredits(b: Bundle): number {
  return (
    b.cards * cardsCost(6) +
    b.promos * CREDIT_COST.full +
    b.edits * CREDIT_COST.redraw +
    (b.trial ?? 0) * CREDIT_COST.fullTrial
  );
}
export function bundleLines(b: Bundle): string[] {
  return [
    b.trial && `홍보물 ${b.trial}장 (디자인 2개 중 고르기)`,
    b.cards && `인스타 카드뉴스 ${b.cards}세트`,
    b.promos && `홍보물 ${b.promos}장 (디자인 4개 중 고르기)`,
    b.edits && `한 칸 다시 받기 ${b.edits}번`,
  ].filter((x): x is string => Boolean(x));
}
/** 요금제마다 켜지는 기능 */
export type Perk = "cards" | "blog" | "research" | "printHq" | "blogPhotos";
const PERK_NAMES: Record<Perk, string> = {
  cards: "카드뉴스",
  blog: "블로그 글",
  research: "시장 조사",
  printHq: "인쇄용 고화질",
  blogPhotos: "블로그 사진",
};

export type PlanCard = {
  id: CreditPlan;
  name: string;
  /** 월 요금(원). 체험은 0, 울트라는 null(별도 문의) */
  price: number | null;
  /** 한 달에 받는 크레딧 (체험은 가입 때 한 번, 울트라는 관리자가 줄 때 채우는 기본값) */
  credits: number;
  /** 한 달 꾸러미 (울트라는 협의라 비움) */
  bundle: Bundle;
  /** 이 정도 만들 수 있어요 (한 줄) */
  example: string;
  /** 누구에게 */
  who: string;
  /** 고를 수 있는 디자인 스타일: auto = 추천만, all = 전체 */
  styles: "auto" | "guide" | "all";
  /** 고를 수 있는 크기 */
  sizes: "xbanner" | "all";
  quality: string;
  keep: string;
  /** 만든 디자인을 최근 몇 개까지 남기나 (null = 무제한, 무료 체험은 7일 규칙을 따로 씀) */
  keepLatest: number | null;
  rollover: string;
  /** 추가 1,000크레딧 가격 (없으면 null) */
  topUp: number | null;
  perks: readonly Perk[];
  extra: string;
};

const ALL_PERKS: readonly Perk[] = ["cards", "printHq", "research", "blog", "blogPhotos"];

function plan(c: Omit<PlanCard, "example">): PlanCard {
  return {
    ...c,
    example: c.price === null ? "필요한 만큼 협의" : bundleLines(c.bundle).join(" + "),
  };
}

export const PLAN_CARDS: readonly PlanCard[] = [
  plan({
    id: "free",
    name: "무료 체험",
    price: 0,
    credits: 300,
    bundle: { cards: 0, promos: 0, edits: 0, trial: 1 },
    who: "처음 써 보는 분",
    styles: "auto",
    sizes: "all",
    quality: "미리보기 (워터마크)",
    keep: "7일",
    keepLatest: null,
    rollover: "—",
    topUp: null,
    perks: [],
    extra: "—",
  }),
  plan({
    id: "starter",
    name: "스타터",
    price: 15900,
    credits: 2050,
    bundle: { cards: 1, promos: 2, edits: 1 },
    who: "가게 하나 · 1인 사업자",
    styles: "all",
    sizes: "all",
    quality: "화면용 + 인쇄용 고화질",
    keep: "최근 50개",
    keepLatest: 50,
    rollover: "—",
    topUp: 7900,
    perks: ["cards", "printHq", "blogPhotos"],
    extra: "카드뉴스",
  }),
  plan({
    id: "pro",
    name: "프로",
    price: 49900,
    credits: 6500,
    bundle: { cards: 2, promos: 7, edits: 5 },
    who: "매달 여러 종류가 필요한 가게",
    styles: "all",
    sizes: "all",
    quality: "화면용 + 인쇄용 고화질",
    keep: "무제한",
    keepLatest: null,
    rollover: "다음 달까지",
    topUp: 7900,
    perks: ["cards", "printHq", "research", "blog", "blogPhotos"],
    extra: "카드뉴스 + 시장 조사",
  }),
  // 울트라: 가격 없이 별도 문의. 크레딧은 관리자가 등급을 줄 때 채우는 기본값
  plan({
    id: "ultra",
    name: "울트라",
    price: null,
    credits: 20000,
    bundle: { cards: 0, promos: 0, edits: 0 },
    who: "여러 매장 · 프랜차이즈 · 대행사",
    styles: "all",
    sizes: "all",
    quality: "화면용 + 인쇄용 고화질",
    keep: "무제한",
    keepLatest: null,
    rollover: "계약대로",
    topUp: null,
    perks: ALL_PERKS,
    extra: "맞춤 크레딧 + 전담 응대",
  }),
];

/** 연간 결제 할인. 1년 요금을 한 번에 내고 크레딧은 월간과 똑같이 매달 채운다. 월 환산 가격은 100원 아래를 버린다. */
export const ANNUAL_DISCOUNT = 0.15;
/** 연간 결제의 월 환산 가격 (울트라·무료는 null) */
export function annualMonthlyPrice(p: PlanCard): number | null {
  return p.price ? Math.floor((p.price * (1 - ANNUAL_DISCOUNT)) / 100) * 100 : null;
}
/** 연간 결제 1년 요금 */
export function annualPrice(p: PlanCard): number | null {
  const m = annualMonthlyPrice(p);
  return m === null ? null : m * 12;
}
export const ANNUAL_LABEL = `연간 결제 ${Math.round(ANNUAL_DISCOUNT * 100)}% 할인`;

/**
 * 가격표(PRICE_ITEMS) — 손님에게 보이는 가격은 이것뿐. 홍보물은 건당, 매주 올리는 인스타 피드 · 블로그는 월 구독(SUB_PLANS).
 * uses = 그 상품으로 받는 작업(안쪽 크레딧 · 원가 계산). 주는 것을 다 써도 planMargin 65% 이상 (plans.test.ts).
 */
/**
 * 요금제 마진 = 남는 돈 ÷ 부가세 뺀 매출. 카드 수수료 3.4%(결제 금액 전체) · 서버·저장소 2% · AI 원가의 해외 결제 수수료 약 1.5% 를 뺀다.
 * 법인세는 회사 이익에 매기므로 요금제마다 넣지 않는다.
 */
export const VAT_RATE = 0.1;
export const CARD_FEE = 0.034;
export const SERVER_SHARE = 0.02;
export const OVERSEAS_FEE = 0.015;
/** 요금제마다 주는 것을 다 썼을 때 지킬 마진 (그림 다시 그리기 1.45번 기준) */
export const MIN_PLAN_MARGIN = 0.65;
export function planMargin(price: number, aiCostWon: number): number {
  const sales = price / (1 + VAT_RATE);
  return (sales - price * (CARD_FEE + SERVER_SHARE) - aiCostWon * (1 + OVERSEAS_FEE)) / sales;
}
export type PriceUses = Partial<Record<CreditAction, number>>;
export type PriceItem = {
  id: string;
  name: string;
  price: number;
  lines: string[];
  uses: PriceUses;
};
export const PRICE_ITEMS: readonly PriceItem[] = [
  {
    id: "basic",
    name: "화면용",
    price: 8900,
    lines: ["시안 최대 4종", "시안 수정·재생성 1회", "온라인 게시용 파일"],
    uses: { full: 1, redraw: 1 },
  },
  {
    id: "plus",
    name: "인쇄용",
    price: 12900,
    lines: [
      "화면용 구성 전체 포함",
      "인쇄용 고화질 파일",
      "시안 수정·재생성 3회",
      "다른 크기 1종 추가 제작",
    ],
    uses: { full: 1, redraw: 4, upscale: 1 },
  },
  {
    id: "premium",
    name: "이벤트 세트",
    price: 20900,
    lines: [
      "인쇄용 구성 전체 포함",
      "포스터·인스타·웹배너 3종 세트",
      "시안 수정·재생성 8회 (30일 이내)",
    ],
    uses: { full: 1, redraw: 10, upscale: 1 },
  },
];
/** 손님 화면에 보여 줄 상품. 나머지 상품은 정보(가격 · 원가 · 마진 테스트)를 두고 보여 주기만 끈다. */
export const SHOWN_ITEM_IDS: readonly string[] = ["basic", "plus"];
export const SUBS_SHOWN = false;
export const SHOWN_PRICE_ITEMS: readonly PriceItem[] = PRICE_ITEMS.filter((p) =>
  SHOWN_ITEM_IDS.includes(p.id),
);
/** 처음 사는 1건(화면용) 가격 — 무료 체험 다음 문턱을 낮춘다 */
export const FIRST_PRICE = 6500;
/**
 * 월 구독 2단계 (인스타 피드 중심, 한 번에 디자인 1개씩 게시물 수로 센다).
 * 포함 수량은 한도까지 다 써도 원가가 가격의 30% 이하 · planMargin 65% 이상이 되게 맞춘다.
 */
export type SubPlan = PriceItem & { pick?: boolean; who: string };
export const SUB_PLANS: readonly SubPlan[] = [
  {
    id: "lite",
    name: "라이트",
    price: 13900,
    who: "정기 게시 매장",
    lines: [
      "인스타 피드 월 8건 (주 2회)",
      `블로그 사진 1회 (최대 ${BLOG_PHOTOS_FREE}장)`,
      "화면용",
    ],
    uses: { feed: 8, blogPhotos: 1 },
  },
  {
    id: "standard",
    name: "스탠다드",
    price: 25900,
    who: "월간 이벤트 운영 매장",
    lines: [
      "라이트 구성 전체 + 블로그 사진 1회 추가",
      "인쇄용 포스터 월 1건 (시안 최대 4종)",
      "웹배너 월 1건 (시안 2종)",
      "건별 결제 30% 할인",
    ],
    uses: { feed: 8, blogPhotos: 2, full: 1, upscale: 1, fullNotice: 1 },
  },
];
/** 구독자가 한도를 넘겨 더 쓸 때 (한 번씩) */
export const SUB_EXTRAS: readonly { label: string; price: number; costWon: number }[] = [
  { label: "피드 1건 추가", price: 1900, costWon: ACTION_COST_WON.feed },
  { label: "블로그 사진 1회 추가", price: 1900, costWon: ACTION_COST_WON.blogPhotos },
  { label: "웹배너 1건 추가", price: 2900, costWon: ACTION_COST_WON.fullNotice },
];
/** 구독자 건당 할인 (스탠다드) */
export const SUB_ITEM_DISCOUNT = 0.3;
/** 선결제 할인 — 6개월권이 주력, 연간은 보조 (연간 결제는 이탈을 약 40% 줄이지만 한 번에 내는 돈이 부담) */
export const SUB_TERMS: readonly { months: number; discount: number; main?: boolean }[] = [
  { months: 6, discount: 0.1, main: true },
  { months: 12, discount: 0.2 },
];
/** 선결제 한 달 값 (원, 10원 단위 버림) */
export function subMonthly(price: number, discount: number): number {
  return Math.floor((price * (1 - discount)) / 10) * 10;
}
/** 상품 하나를 다 썼을 때 원가(원) */
export function itemCostWon(p: Pick<PriceItem, "uses">): number {
  return (Object.entries(p.uses) as [CreditAction, number][]).reduce(
    (s, [a, n]) => s + ACTION_COST_WON[a] * n,
    0,
  );
}
/** 상품 하나에 들어 있는 안쪽 크레딧 (결제를 열 때 사면 이만큼 채움) */
export function itemCredits(p: Pick<PriceItem, "uses">): number {
  return (Object.entries(p.uses) as [CreditAction, number][]).reduce(
    (s, [a, n]) => s + CREDIT_COST[a] * n,
    0,
  );
}

/** 가장 싼 상품 가격 (첫 화면 "한 개 ○원부터" = 기본) */
export function lowestPaidPrice(): number {
  return Math.min(...PRICE_ITEMS.map((p) => p.price));
}

/** 건당 구매 (구독 없이 한 번). 홍보물 1장 = 시안 4장 + 수정 몇 번. 사면 그 크레딧을 받는다. */
export const SINGLE_PURCHASES = [
  {
    id: "single_screen",
    name: "홍보물 1장 · 화면용",
    price: 5900,
    credits: 800,
    lines: ["디자인 4개 중 고르기", "한 칸 다시 받기 1번", "화면용"],
  },
  {
    id: "single_print",
    name: "홍보물 1장 · 인쇄용",
    price: 8900,
    credits: 1050,
    lines: ["디자인 4개 중 고르기", "한 칸 다시 받기 2번", "인쇄용 고화질"],
  },
  {
    id: "single_cards",
    name: "인스타 카드뉴스 1세트",
    price: 9900,
    credits: 900,
    lines: ["카드뉴스 6장", "수정 2번"],
  },
] as const;

export function planCard(id: CreditPlan): PlanCard {
  return PLAN_CARDS.find((p) => p.id === id) ?? PLAN_CARDS[0];
}

/** 이 요금제에서 켜지는 기능인지 */
export function hasPerk(plan: CreditPlan, perk: Perk): boolean {
  return planCard(plan).perks.includes(perk);
}
/** 잠긴 기능에 붙일 "○○ 전용" (유료 요금제 전부면 "유료 전용") */
export function perkLabel(perk: Perk): string {
  const ok = PLAN_CARDS.filter((p) => p.id !== "free" && p.perks.includes(perk));
  return ok.length === PLAN_CARDS.length - 1
    ? "유료 전용"
    : `${ok.map((p) => p.name).join("·")} 전용`;
}
/** 잠긴 기능을 눌렀을 때 문장 ("카드뉴스는 유료 전용이에요.") */
export function perkLockedMessage(perk: Perk): string {
  const name = PERK_NAMES[perk];
  const josa =
    /[가-힣]$/.test(name) && (name.charCodeAt(name.length - 1) - 0xac00) % 28 === 0 ? "는" : "은";
  return `${name}${josa} ${perkLabel(perk)}이에요.`;
}

/** 크레딧 쓰는 곳 (요금제 화면 표) */
export const CREDIT_USES: { label: string; credits: number }[] = [
  {
    label: "새 홍보물 · 포스터·SNS 피드 (시안 2개 + 다른 시안 2개 만들기)",
    credits: CREDIT_COST.full,
  },
  {
    label: "안내문 홍보물 · 휴무·시간표·가격표 등 (디자인 2개 중 고르기)",
    credits: CREDIT_COST.fullNotice,
  },
  {
    label: "무료 체험 홍보물 (디자인 2개 중 고르기, 무료 체험에만)",
    credits: CREDIT_COST.fullTrial,
  },
  { label: "이 시안 다시 만들기 (한 장)", credits: CREDIT_COST.redraw },
  { label: "사진 편집 · 배경 지우기 (상품만 오리기)", credits: CREDIT_COST.photoCut },
  { label: "사진 편집 · 선명하게 (화질 올리기)", credits: CREDIT_COST.photoSharp },
  {
    label: "사진 편집 · 스튜디오 사진으로 (폰 사진을 깔끔한 상품 사진으로)",
    credits: CREDIT_COST.photoStudio,
  },
  { label: "새 홍보물 · 전단지·X배너·현수막 (시안 4장)", credits: CREDIT_COST.analyze },
  { label: "사진 다시 만들기 (시안 4장)", credits: CREDIT_COST.imageSet },
  { label: "말로 고치기 (글·색·위치)", credits: CREDIT_COST.edit },
  { label: "말로 고치기 + 새 사진", credits: CREDIT_COST.edit + CREDIT_COST.image },
  {
    label: "디자인 검수 (새 디자인마다 한 번은 무료, 다시 검수할 때)",
    credits: CREDIT_COST.review,
  },
  {
    label: `인쇄용 고화질 (사진 1장 처음 한 번, ${perkLabel("printHq")})`,
    credits: CREDIT_COST.upscale,
  },
  {
    label: `인스타 카드뉴스 한 세트 (글 + 표지 사진 ${fmtCredits(CREDIT_COST.cards)}, 내용 장마다 사진 ${fmtCredits(CREDIT_COST.image)} · 6장 ${fmtCredits(cardsCost(6))}, ${perkLabel("cards")})`,
    credits: cardsCost(6),
  },
  { label: "카드뉴스 한 장 문구 다시 쓰기 (더 짧게·자세히·재밌게)", credits: CREDIT_COST.rewrite },
  // 블로그 사진
  {
    label: `블로그 사진 (정보성 글을 읽고 어울리는 사진 ${BLOG_PHOTOS_FREE}장까지, ${perkLabel("blogPhotos")})`,
    credits: CREDIT_COST.blogPhotos,
  },
  {
    label: `블로그 사진 한 장 다시 그리기 (${BLOG_PHOTOS_FREE}장 다음부터)`,
    credits: CREDIT_COST.blogPhoto,
  },
  { label: "메뉴판 (음식점·카페, 글자 확인을 통과한 디자인 2장)", credits: CREDIT_COST.menu },
  // 쿠폰: 그림 AI 없이 화면이 그려 원가가 없어 포스터보다 싸다. 같은 쿠폰은 처음 다운로드 때 한 번만
  {
    label: "쿠폰 · 스탬프 적립 카드·할인권 (명함 크기, 같은 쿠폰은 처음 다운로드 때 한 번만)",
    credits: CREDIT_COST.coupon,
  },
  {
    label: `시장 조사 (요청에 평균 가격·다른 가게 참고, ${perkLabel("research")})`,
    credits: CREDIT_COST.research,
  },
  { label: "편집기에서 직접 고치기 · 이미지 저장", credits: 0 },
];

/** 화면에 보내는 내 크레딧 상태. trial = 무료 체험 상태(받음 · 하루 상한으로 대기), 체험 계정만 */
export type CreditStatus = {
  plan: CreditPlan;
  balance: number;
  unlimited: boolean;
  trial?: "granted" | "waiting";
};

/** 요금제에서 고를 수 있는 디자인 스타일인지 (auto = 추천, shop = 매장 배너형, 나머지 = 가이드 스타일) */
export function styleAllowed(plan: CreditPlan, preset: string): boolean {
  const c = planCard(plan).styles;
  if (c === "all") return true;
  if (c === "guide") return preset !== "shop";
  return preset === "auto";
}
export function sizeAllowed(plan: CreditPlan, sizeId: string): boolean {
  return planCard(plan).sizes === "all" || sizeId === "xbanner";
}
/** 잠긴 항목에 붙일 "○○ 전용" (유료 요금제 전부면 "유료 전용", 아니면 쓸 수 있는 요금제 이름) */
export function unlockLabel(kind: "style" | "size", value: string): string {
  const ok = PLAN_CARDS.filter(
    (p) =>
      p.id !== "free" && (kind === "style" ? styleAllowed(p.id, value) : sizeAllowed(p.id, value)),
  );
  if (!ok.length) return "";
  return ok.length === PLAN_CARDS.length - 1
    ? "유료 전용"
    : `${ok.map((p) => p.name).join("·")} 전용`;
}

/** 인쇄용 고화질(사진 2배 키우기)을 쓸 수 있는 요금제 */
export function printHqAllowed(plan: CreditPlan): boolean {
  return hasPerk(plan, "printHq");
}
/** 화면용 PNG 만 받는 요금제 (지금 요금제에는 없음 — 무료 체험은 워터마크 미리보기로 따로) */
export function screenOnly(plan: CreditPlan): boolean {
  return plan !== "free" && !hasPerk(plan, "printHq");
}
/** 무료 체험은 미리보기에 워터마크 (화면·내려받기) */
export function watermarkOn(plan: CreditPlan): boolean {
  return plan === "free";
}
/** 인스타 카드뉴스를 만들 수 있는 요금제 */
export function cardsAllowed(plan: CreditPlan): boolean {
  return hasPerk(plan, "cards");
}
/** 블로그 글 자동 작성을 쓸 수 있는 요금제 (범위 밖이라 표에는 안 보임) */
export function blogPhotosAllowed(plan: CreditPlan): boolean {
  return hasPerk(plan, "blogPhotos");
}
export function blogAllowed(plan: CreditPlan): boolean {
  return hasPerk(plan, "blog");
}
/** 시장 조사(웹 검색으로 평균 가격·다른 가게 짜임새)를 쓸 수 있는 요금제 */
export function researchAllowed(plan: CreditPlan): boolean {
  return hasPerk(plan, "research");
}
