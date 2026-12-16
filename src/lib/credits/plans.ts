/**
 * 크레딧 요금제. 화면·서버가 같이 쓰는 **요금 숫자의 한 곳** — 요금제 화면·첫 화면 설명·자주 묻는 질문·약관·가입 후 추천 카드가
 * 모두 여기서 읽는다 (2026-11-18 점검: "월 4,900원"이 site.ts 에 따로 적혀 있어 요금을 바꾸면 어긋나던 것).
 *
 * 요금제 = 무료 체험 · 스타터 · 프로 · 울트라 (2026-11-18 사용자 결정 AGENT_SYNC P-025 "확정, 가격 숫자도 초안대로",
 * 이름 "개인" → "스타터"(가입 후 질문의 '개인'과 겹쳐서), 기획 docs/agents/prompts/PRICING_PLAN_PROMPT.md 4장).
 * - 무료 체험 300크레딧 = 홍보물 1장 (카드뉴스 빼고 모든 크기, 워터마크 미리보기, 사용자 선택)
 * - 스타터 월 15,900원 2,050 · 프로 월 49,900원 6,500 (2026-11-20 사용자 "문턱을 낮게 B": 다시 그리는 비용을 넣으니 12,900 · 39,000 은 마진 60%대) · 울트라 별도 문의 (가격 안 적음, 관리자가 손으로 등급·크레딧을 줌)
 * - 카드뉴스는 유료 전부, 블로그는 범위 밖이라 요금제 표·꾸러미에서 뺌(화면은 프로·울트라·관리자만), 시장 조사는 프로부터
 * - 아직 없는 상품(상세페이지·메뉴판·쿠폰)은 꾸러미·결제에 넣지 않는다
 * 크레딧은 속으로 한 통으로 세고(어느 것에 써도 됨), 화면에는 한 달 꾸러미 개수로 보여 준다. 꾸러미 합 = 한 달 크레딧 (plans.test.ts).
 * 요금은 부가세 포함 표기. 마진 = 부가세·결제 수수료 3.3% 뺀 순매출에서 원가(ACTION_COST_WON)를 뺀 비율 —
 * 크레딧을 크레딧당 원가가 가장 비싼 곳에 다 써도 약 70% (프로는 지금 3D 엔진 기준 약 68%, 콜라주 엔진이면 약 72%).
 * 예전 등급(라이트·스탠다드, 2026-11-18 전에 관리자가 준 것)은 parsePlan 이 스타터·프로로 읽는다.
 * 결제는 아직 없다 (요금제 화면은 "결제 준비 중").
 */

export const PLAN_IDS = ["free", "starter", "pro", "ultra"] as const;
export type CreditPlan = (typeof PLAN_IDS)[number];

/** 예전 등급 이름 → 새 등급 (2026-11-18 전에 credits/{uid}.plan 에 저장된 값) */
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

/**
 * 작업별 크레딧 (2026-10-23 사용자 지시로 100 단위).
 * 새 디자인 200 = 분석 + (그 디자인의 첫 설계·사진·검수는 무료 쿠폰)
 * image = 사진 1장, imageSet = 사진 다시 만들기 시안 4장 200 (2026-11-18 150 → 200: 원가 약 250원이라 150 이면 크레딧당 원가가 가장 비싸
 *   연간 할인 15% 에서 마진 하한이 깨짐. 원가 ÷ 1.45 를 50 단위로 올림), edit = 수정 1번 150 (전체 렌더에서는 다시 그리기라 약 220원)
 */
/*
 * 2026-11-19 새 엔진(전체 렌더)을 손님 화면에 붙이며 (사용자 결정 "A안, 무료 체험 2장 고정, 건당 4,900 · 6,900 · 9,900"):
 * full = 새 홍보물(포스터·SNS 피드) = 서로 다른 기법 4장 650 (원가 약 940원) · fullTrial = 무료 체험 1건 = 2장 300 (무료 체험에만)
 * fullNotice = 안내문 상황(휴무·시간표·가격표 등, situations.ts NOTICE_KEYS) 2장 350 (원가 약 506원 ÷ 1.45, 2026-11-20 사용자 "원가도 같이 정해")
 * redraw = 한 장 다시 그리기 150 (약 218원) · analyze(예전 엔진 새 디자인: 전단지·X배너·현수막) 200 → 250
 *   (예전 엔진 첫 마무리·검수까지 원가 약 335원이라 200 이면 크레딧당 원가가 가장 비싸 건당 화면용 마진이 70% 밑으로 떨어짐)
 * blogPhotos = 블로그 사진 한 번 300 (2026-11-20 P-035, 대표 "추천대로"): 글 읽고 자리 고르기 약 25원 + 글자 없는 사진(Seedream) 6장까지 약 60원씩 ≈ 385원 ÷ 1.45 ≈ 265 → 300.
 *   만든 쿠폰으로 사진 6장까지(처음 사진 + 다시 그리기) 무료, 그 뒤 blogPhoto = 한 장 다시 그리기 50 (약 60원)
 * menu = 메뉴판 한 번 = 2장 350 (2026-11-21 사용자 답 "메뉴판 2장", 안내문과 같은 값. 원가 = 그림 2장 × 316 + 글자 읽기 2번 약 30원 ≈ 662원).
 *   상품 칸은 만들었지만 아직 닫힘 (productRules MENU_OPEN, 관리자만)
 * feed = 구독 인스타 피드 1개 = 분석 + 디자인 1장 200 (2026-11-24 요금표 재구성: 구독은 게시물 수 중심, 원가 약 401원 → 크레딧당 2원으로 4장 건보다 싸지 않게)
 */
export const CREDIT_COST = { analyze: 250, design: 100, image: 100, imageSet: 200, edit: 150, upscale: 100, research: 200, cards: 200, rewrite: 100, blog: 200, review: 100, full: 650, fullTrial: 300, fullNotice: 350, redraw: 150, photoCut: 50, photoSharp: 50, photoStudio: 200, blogPhotos: 300, blogPhoto: 50, menu: 350, coupon: 100, feed: 200 } as const;
export type CreditAction = keyof typeof CREDIT_COST;
/**
 * 새 홍보물 쿠폰(처음 그리는 4장·무료 체험 2장)이 살아 있는 시간 (2026-11-24 ③ "디자인 2개 먼저, 2개는 원할 때":
 * 나머지 2장을 나중에 내 디자인에서 다시 열어 받아도 무료가 되게 30분 → 7일. 장수는 그대로라 원가는 늘지 않음)
 */
export const FULL_TICKET_MS = 7 * 24 * 60 * 60 * 1000;
/** 블로그 사진 한 번에 무료로 그리는 장수 (처음 사진 + 다시 그리기, credits.ts 쿠폰) */
export const BLOG_PHOTOS_FREE = 6;

/**
 * 작업 1번 원가(원, 어림). 관리자 통계의 예상 AI 원가와 요금제 마진 테스트가 같이 쓴다.
 * fill 은 크레딧을 쓰지 않는 작업. 원가가 바뀌면 여기만 고친다.
 */
/**
 * 손님에게 나간 그림 한 장의 실제 원가 (2026-11-20 사용자 "제작 중 다시 그리는 비용도 요금제에 포함"):
 * 렌더 약 218원 × 평균 약 1.45번 (글자 검사에 걸리면 한 번 더 그림 · 두 번 다 떨어지면 크레딧은 돌려주지만 fal 값은 냄).
 * 1.45 는 2026-11-20 예시 그림 시험 약 60장에서 어림한 값 — 관리자 통계(실제 원가, 2026-11-24 부터)에 실제 비율이 쌓이면 다시 맞춘다.
 * 2026-11-24 첫 실측(포스터 4장 건 1,189원): 그린 장마다 글자 읽기(Claude) 약 10원이 더 든다 → 한 번 그리기 = 218 + 10.
 *   분석은 실측 54원이지만 사진·긴 글이 붙으면 늘어 70원 그대로. 실측 다시 그리기 비율은 1.25번(한 건)이라 1.45 그대로.
 * 2026-12-10 그림 엔진을 GPT Image 2.5 Flare 로 바꿈 (fullRender IMAGE_ENGINE): 렌더 약 93원 ($0.064, 밑그림 입력값 포함).
 *   엔진을 "nanoPro" 로 되돌리면 이 값도 218 로 되돌린다.
 */
export const RENDER_WON = 93;
export const TEXT_READ_WON = 10;
export const RENDER_TRIES = 1.45;
/** 손님에게 간 그림 한 장 (다시 그리기·글자 읽기 포함) = 149원 */
export const DELIVERED_WON = Math.round((RENDER_WON + TEXT_READ_WON) * RENDER_TRIES);
const DELIVERED = DELIVERED_WON;
/** 사진 먼저 (2026-11-25 사용자 "650크레딧 안에 넣고" → "가격 모두 올리기"): 새 홍보물 한 건에 글자 없는 사진 2장 (글자 읽기 없음) */
export const PHOTO_SET_WON = 2 * RENDER_WON;
export const ACTION_COST_WON: Readonly<Record<CreditAction | "fill", number>> = { fill: 20, analyze: 70, design: 30, image: 100, imageSet: 250, edit: 30, upscale: 59, research: 150, cards: 70, rewrite: 15, blog: 110, review: 45, full: 70 + 4 * DELIVERED + PHOTO_SET_WON, fullTrial: 70 + 2 * DELIVERED, fullNotice: 70 + 2 * DELIVERED, redraw: DELIVERED, photoCut: 25, photoSharp: 59, photoStudio: RENDER_WON, blogPhotos: 25 + 6 * 60, blogPhoto: 60, menu: 2 * DELIVERED + 30, coupon: 0, feed: 70 + DELIVERED };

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

/** 한 달 꾸러미 (크레딧을 이만큼 쓰면 나오는 양. 크레딧은 한 통이라 다른 것에 써도 된다). promos = 한 장짜리 홍보물(포스터·배너 등) */
/** trial = 무료 체험 홍보물 (디자인 2장, 2026-11-19). promos = 새 홍보물 (서로 다른 디자인 4장 중 고르기), edits = 한 장 다시 그리기 */
export type Bundle = { cards: number; promos: number; edits: number; trial?: number };
export function bundleCredits(b: Bundle): number {
  return b.cards * cardsCost(6) + b.promos * CREDIT_COST.full + b.edits * CREDIT_COST.redraw + (b.trial ?? 0) * CREDIT_COST.fullTrial;
}
export function bundleLines(b: Bundle): string[] {
  return [b.trial && `홍보물 ${b.trial}장 (디자인 2개 중 고르기)`, b.cards && `인스타 카드뉴스 ${b.cards}세트`, b.promos && `홍보물 ${b.promos}장 (디자인 4개 중 고르기)`, b.edits && `한 칸 다시 받기 ${b.edits}번`].filter((x): x is string => Boolean(x));
}
/** 요금제마다 켜지는 기능 */
export type Perk = "cards" | "blog" | "research" | "printHq" | "blogPhotos";
const PERK_NAMES: Record<Perk, string> = { cards: "카드뉴스", blog: "블로그 글", research: "시장 조사", printHq: "인쇄용 고화질", blogPhotos: "블로그 사진" };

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
  /** 고를 수 있는 크기 (2026-11-18 무료 체험도 모든 크기) */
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
  return { ...c, example: c.price === null ? "필요한 만큼 협의" : bundleLines(c.bundle).join(" + ") };
}

export const PLAN_CARDS: readonly PlanCard[] = [
  plan({ id: "free", name: "무료 체험", price: 0, credits: 300, bundle: { cards: 0, promos: 0, edits: 0, trial: 1 }, who: "처음 써 보는 분", styles: "auto", sizes: "all", quality: "미리보기 (워터마크)", keep: "7일", keepLatest: null, rollover: "—", topUp: null, perks: [], extra: "—" }),
  plan({ id: "starter", name: "스타터", price: 15900, credits: 2050, bundle: { cards: 1, promos: 2, edits: 1 }, who: "가게 하나 · 1인 사업자", styles: "all", sizes: "all", quality: "화면용 + 인쇄용 고화질", keep: "최근 50개", keepLatest: 50, rollover: "—", topUp: 7900, perks: ["cards", "printHq", "blogPhotos"], extra: "카드뉴스" }),
  plan({ id: "pro", name: "프로", price: 49900, credits: 6500, bundle: { cards: 2, promos: 7, edits: 5 }, who: "매달 여러 종류가 필요한 가게", styles: "all", sizes: "all", quality: "화면용 + 인쇄용 고화질", keep: "무제한", keepLatest: null, rollover: "다음 달까지", topUp: 7900, perks: ["cards", "printHq", "research", "blog", "blogPhotos"], extra: "카드뉴스 + 시장 조사" }),
  // 울트라 (2026-11-18): 가격을 적지 않고 별도 문의. 크레딧은 관리자가 회원 관리에서 등급을 줄 때 채우는 기본값 (계약마다 다름)
  plan({ id: "ultra", name: "울트라", price: null, credits: 20000, bundle: { cards: 0, promos: 0, edits: 0 }, who: "여러 매장 · 프랜차이즈 · 대행사", styles: "all", sizes: "all", quality: "화면용 + 인쇄용 고화질", keep: "무제한", keepLatest: null, rollover: "계약대로", topUp: null, perks: ALL_PERKS, extra: "맞춤 크레딧 + 전담 응대" }),
];

/**
 * 연간 결제 할인 (2026-11-18 사용자 결정 "15%"). 1년 요금을 한 번에 내고, 크레딧은 월간과 똑같이 매달 채운다.
 * 15% = 결제를 열 때(콜라주 엔진, 새 디자인 원가 약 290원) 크레딧을 가장 비싼 곳에 다 써도 월간과 같은 마진 하한(스타터 약 70% · 프로 약 68%)을
 * 지키는 최대치 (계산 상한 약 14~15%). 월 환산 가격은 100원 아래를 버림 → 스타터 13,500 · 프로 42,400.
 * 2026-11-20 다시 그리는 비용을 넣으면 최악 기준 약 64% — 사용자 결정 "15% 그대로" (연간은 크레딧을 다 안 쓰는 경우가 많아, 실제 사용률이 쌓이면 다시 봄).
 */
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
 * 가격표 (2026-11-24 사용자 결정 "최종안 요금제표로 가자"): 손님에게 보이는 가격은 이것뿐.
 * 사장님 홍보물 = 한 개씩 사는 건당 3단계 (기본 · 고급 · 이벤트 세트), 매주 올리는 인스타 피드·블로그 = 월 구독 (SUB_PLANS, 2026-11-24 요금제·확장 전략).
 * 까닭 (대화 기록): 월 요금이면 손님이 미리캔버스(월 14,900원 무제한)와 비교해 그림마다 원가가 드는 우리가 불리 → 외주(최저 약 9,900원, 기본 디자인 1개)와 비교되는 건당이 주력.
 * 스타터·프로 구독·연간 결제·추가 크레딧은 손님 화면에서 뺐다 (PLAN_CARDS 는 관리자가 주는 등급·기능 잠금용으로만 남음, 결제를 열 때 정리).
 * uses = 그 상품으로 받는 작업 (안쪽 크레딧·원가 계산). 크레딧은 결제를 열 때까지 안쪽 계산 단위로만 쓴다.
 * 마진 = 주는 것을 다 썼을 때 카드 수수료·서버·해외 결제 수수료까지 뺀 planMargin 65% 이상 (plans.test.ts, 2026-11-24 사용자 "65% 안"),
 * 광고는 넣지 않음 (사용자와 합의: 기다리는 화면에는 우리 업그레이드만).
 * 아직 없는 기능이 들어 있음 — 결제를 열기 전에 만들 것: 크기 하나 더 · 크기 세트 3가지(같은 디자인으로 다른 크기) · 30일 기한 · 첫 1건 가격.
 */
/**
 * 요금제 마진 (2026-11-24 사용자 "카드 수수료·추후 붙을 세금까지 넣은 요금제인지 확인" → "65% 안으로"):
 * 예전 계산(가격 ÷ 1.1 × (1 − 3.3%))은 카드 수수료를 부가세 뺀 금액에만 매기고 서버비·해외 결제 수수료를 빼지 않아 약 5%p 높게 나왔다.
 * 부가세 뺀 매출 = 가격 ÷ 1.1 (요금은 부가세 포함 표기) · 카드 수수료 3.4% = 결제 금액 전체에 (토스페이먼츠 일반 카드, 수수료의 부가세는 공제)
 * · 서버·저장소 = 결제 금액의 2% (전략 문서 가정) · AI 원가(fal·Anthropic, 해외 결제)에 카드 해외 이용 수수료 약 1.5% (추정).
 * 마진 = 남는 돈 ÷ 부가세 뺀 매출. 법인세는 고정비(인건비 등)를 다 뺀 회사 이익에 매겨서 요금제마다 넣지 않는다 (전략 문서 매출 계산).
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
export type PriceItem = { id: string; name: string; price: number; lines: string[]; uses: PriceUses };
export const PRICE_ITEMS: readonly PriceItem[] = [
  // 2026-11-25 컨설팅 → 사용자 "추천 순서대로 이름 바꾸기": 기본·고급 → 화면용·인쇄용 (손님이 "매장에 붙일 건가?"로 바로 고르게), 버튼 이름과 같은 말로
  { id: "basic", name: "화면용", price: 8900, lines: ["시안 최대 4종", "시안 수정·재생성 1회", "온라인 게시용 파일"], uses: { full: 1, redraw: 1 } },
  { id: "plus", name: "인쇄용", price: 12900, lines: ["화면용 구성 전체 포함", "인쇄용 고화질 파일", "시안 수정·재생성 3회", "다른 크기 1종 추가 제작"], uses: { full: 1, redraw: 4, upscale: 1 } },
  // 2026-11-24 요금제·확장 전략(docs/agents/strategy-2026-11-24-pricing-expansion.md): 이름 "프리미엄" → "이벤트 세트" (이벤트 한 번에 준비)
  // 2026-11-24 65% 안: 17,900 → 18,900 (카드 수수료·서버비를 넣으니 63.7%)
  { id: "premium", name: "이벤트 세트", price: 20900, lines: ["인쇄용 구성 전체 포함", "포스터·인스타·웹배너 3종 세트", "시안 수정·재생성 8회 (30일 이내)"], uses: { full: 1, redraw: 10, upscale: 1 } },
];
/**
 * 손님 화면(요금제·첫 화면 요금표·자주 묻는 질문)에 보여 줄 상품 (2026-11-25 컨설팅 → 사용자 "이벤트 세트랑 구독 숨기고 진행"):
 * 첫 유료 출시는 화면용·인쇄용 둘만 고르게 하고, 이벤트 세트·구독은 실제로 살 수 있을 때 연다 (출시 단계 결제 2차).
 * 상품 정보(가격·원가·마진 테스트)는 그대로 두고 보여 주기만 끈다. 약관은 그대로.
 */
export const SHOWN_ITEM_IDS: readonly string[] = ["basic", "plus"];
export const SUBS_SHOWN = false;
export const SHOWN_PRICE_ITEMS: readonly PriceItem[] = PRICE_ITEMS.filter((p) => SHOWN_ITEM_IDS.includes(p.id));
/** 처음 사는 1건 (기본) 가격 — 무료 체험 다음 문턱 낮추기 */
export const FIRST_PRICE = 6500;
/**
 * 월 구독 2단계 (2026-11-24 요금제·확장 전략: 이벤트용은 건당, 매주 올리는 것은 구독 — 인스타 피드 중심).
 * 전략 문서 제안 = 라이트 "인스타 피드 8장 + 블로그 사진 4번" 이지만 한도까지 다 쓰면 원가가 가격의 33~36%라
 * 문서의 원가 규칙(가격의 30% 이하, 마진 68% 이상)에 맞게 블로그 사진을 2번으로 맞췄다 (문서도 "포함 수량은 제안값, 원가를 재고 확정").
 * 2026-11-24 요금표 재구성 (사용자 "현재 기록을 바탕으로 제일 최적화된 요금표", 실측 원가): 예전 라이트 "피드 8장"은 내용 2개 × 디자인 4장이라
 *   주 2회 올리는 가게에 필요한 "다른 게시물 8개"가 아니었다 → 게시물 8개 · 한 번에 디자인 1개(원가 약 401원, 4장 건의 3분의 1).
 *   글자 읽기 원가를 넣으면 예전 스탠다드가 마진 67.9%로 68% 밑 → 웹배너 2번 → 1번. 계산 = docs/agents/strategy-2026-11-24-pricing-expansion.md "요금표 재구성".
 *   한 번에 디자인 1개로 만드는 구독 피드는 결제를 열기 전에 만들 것 (지금 엔진은 4장·2장).
 * 같은 날 65% 안 (카드 수수료·서버비·해외 결제 수수료를 넣은 planMargin): 라이트 12,900 → 13,900 · 스탠다드 22,900 → 23,900.
 *   라이트는 미리캔버스 Pro(14,900)보다 싸고, 스탠다드는 라이트 + 고급(25,800)보다 싸다.
 */
export type SubPlan = PriceItem & { pick?: boolean; who: string };
export const SUB_PLANS: readonly SubPlan[] = [
  { id: "lite", name: "라이트", price: 13900, who: "정기 게시 매장", lines: ["인스타 피드 월 8건 (주 2회)", `블로그 사진 1회 (최대 ${BLOG_PHOTOS_FREE}장)`, "화면용"], uses: { feed: 8, blogPhotos: 1 } },
  { id: "standard", name: "스탠다드", price: 25900, who: "월간 이벤트 운영 매장", lines: ["라이트 구성 전체 + 블로그 사진 1회 추가", "인쇄용 포스터 월 1건 (시안 최대 4종)", "웹배너 월 1건 (시안 2종)", "건별 결제 30% 할인"], uses: { feed: 8, blogPhotos: 2, full: 1, upscale: 1, fullNotice: 1 } },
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
  return (Object.entries(p.uses) as [CreditAction, number][]).reduce((s, [a, n]) => s + ACTION_COST_WON[a] * n, 0);
}
/** 상품 하나에 들어 있는 안쪽 크레딧 (결제를 열 때 사면 이만큼 채움) */
export function itemCredits(p: Pick<PriceItem, "uses">): number {
  return (Object.entries(p.uses) as [CreditAction, number][]).reduce((s, [a, n]) => s + CREDIT_COST[a] * n, 0);
}

/** 가장 싼 상품 가격 (첫 화면 "한 개 ○원부터" = 기본) */
export function lowestPaidPrice(): number {
  return Math.min(...PRICE_ITEMS.map((p) => p.price));
}

/**
 * 건당 구매 (구독 없이 한 번, 2026-11-18). 홍보물 1장 = 시안 4장 + 수정 몇 번. 결제는 아직 없음. 사면 그 크레딧을 받는다.
 */
export const SINGLE_PURCHASES = [
  { id: "single_screen", name: "홍보물 1장 · 화면용", price: 5900, credits: 800, lines: ["디자인 4개 중 고르기", "한 칸 다시 받기 1번", "화면용"] },
  { id: "single_print", name: "홍보물 1장 · 인쇄용", price: 8900, credits: 1050, lines: ["디자인 4개 중 고르기", "한 칸 다시 받기 2번", "인쇄용 고화질"] },
  { id: "single_cards", name: "인스타 카드뉴스 1세트", price: 9900, credits: 900, lines: ["카드뉴스 6장", "수정 2번"] },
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
  return ok.length === PLAN_CARDS.length - 1 ? "유료 전용" : `${ok.map((p) => p.name).join("·")} 전용`;
}
/** 잠긴 기능을 눌렀을 때 문장 ("카드뉴스는 유료 전용이에요.") */
export function perkLockedMessage(perk: Perk): string {
  const name = PERK_NAMES[perk];
  const josa = /[가-힣]$/.test(name) && (name.charCodeAt(name.length - 1) - 0xac00) % 28 === 0 ? "는" : "은";
  return `${name}${josa} ${perkLabel(perk)}이에요.`;
}

/** 크레딧 쓰는 곳 (요금제 화면 표). 블로그는 범위 밖이라 뺌 (2026-11-18) */
export const CREDIT_USES: { label: string; credits: number }[] = [
  { label: "새 홍보물 · 포스터·SNS 피드 (시안 2개 + 다른 시안 2개 만들기)", credits: CREDIT_COST.full },
  { label: "안내문 홍보물 · 휴무·시간표·가격표 등 (디자인 2개 중 고르기)", credits: CREDIT_COST.fullNotice },
  { label: "무료 체험 홍보물 (디자인 2개 중 고르기, 무료 체험에만)", credits: CREDIT_COST.fullTrial },
  { label: "이 시안 다시 만들기 (한 장)", credits: CREDIT_COST.redraw },
  // 사진 편집기 (2026-11-20 P-030)
  { label: "사진 편집 · 배경 지우기 (상품만 오리기)", credits: CREDIT_COST.photoCut },
  { label: "사진 편집 · 선명하게 (화질 올리기)", credits: CREDIT_COST.photoSharp },
  { label: "사진 편집 · 스튜디오 사진으로 (폰 사진을 깔끔한 상품 사진으로)", credits: CREDIT_COST.photoStudio },
  { label: "새 홍보물 · 전단지·X배너·현수막 (시안 4장)", credits: CREDIT_COST.analyze },
  { label: "사진 다시 만들기 (시안 4장)", credits: CREDIT_COST.imageSet },
  { label: "말로 고치기 (글·색·위치)", credits: CREDIT_COST.edit },
  { label: "말로 고치기 + 새 사진", credits: CREDIT_COST.edit + CREDIT_COST.image },
  { label: "디자인 검수 (새 디자인마다 한 번은 무료, 다시 검수할 때)", credits: CREDIT_COST.review },
  { label: `인쇄용 고화질 (사진 1장 처음 한 번, ${perkLabel("printHq")})`, credits: CREDIT_COST.upscale },
  { label: `인스타 카드뉴스 한 세트 (글 + 표지 사진 ${fmtCredits(CREDIT_COST.cards)}, 내용 장마다 사진 ${fmtCredits(CREDIT_COST.image)} · 6장 ${fmtCredits(cardsCost(6))}, ${perkLabel("cards")})`, credits: cardsCost(6) },
  { label: "카드뉴스 한 장 문구 다시 쓰기 (더 짧게·자세히·재밌게)", credits: CREDIT_COST.rewrite },
  // 블로그 사진 (2026-11-20 P-035)
  { label: `블로그 사진 (정보성 글을 읽고 어울리는 사진 ${BLOG_PHOTOS_FREE}장까지, ${perkLabel("blogPhotos")})`, credits: CREDIT_COST.blogPhotos },
  { label: `블로그 사진 한 장 다시 그리기 (${BLOG_PHOTOS_FREE}장 다음부터)`, credits: CREDIT_COST.blogPhoto },
  // 메뉴판 (2026-11-21 열림)
  { label: "메뉴판 (음식점·카페, 글자 확인을 통과한 디자인 2장)", credits: CREDIT_COST.menu },
  // 쿠폰 (2026-11-22): 그림 AI 없이 화면이 그려 원가가 없음 → 포스터보다 싸게 (사용자 결정 5 ①). 같은 쿠폰은 처음 다운로드 때 한 번만
  { label: "쿠폰 · 스탬프 적립 카드·할인권 (명함 크기, 같은 쿠폰은 처음 다운로드 때 한 번만)", credits: CREDIT_COST.coupon },
  { label: `시장 조사 (요청에 평균 가격·다른 가게 참고, ${perkLabel("research")})`, credits: CREDIT_COST.research },
  { label: "편집기에서 직접 고치기 · 이미지 저장", credits: 0 },
];

/** 화면에 보내는 내 크레딧 상태 */
/** trial = 무료 체험 상태 (받음 · 하루 상한으로 대기), 체험 계정만 — P-008 화면이 "다 씀"과 "대기"를 가르게 */
export type CreditStatus = { plan: CreditPlan; balance: number; unlimited: boolean; trial?: "granted" | "waiting" };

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
  const ok = PLAN_CARDS.filter((p) => p.id !== "free" && (kind === "style" ? styleAllowed(p.id, value) : sizeAllowed(p.id, value)));
  if (!ok.length) return "";
  return ok.length === PLAN_CARDS.length - 1 ? "유료 전용" : `${ok.map((p) => p.name).join("·")} 전용`;
}

/** 인쇄용 고화질(사진 2배 키우기)을 쓸 수 있는 요금제 */
export function printHqAllowed(plan: CreditPlan): boolean {
  return hasPerk(plan, "printHq");
}
/** 화면용 PNG 만 받는 요금제 (2026-11-18 요금제부터는 없음 — 무료 체험은 워터마크 미리보기로 따로) */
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

/**
 * 관리 서비스 패키지 (담당자가 매달 대신 만들고 올리는 서비스). 첫 화면 표 · 자주 묻는 질문 · 비교 칸이 같이 읽는다.
 * 손님이 사이트에서 결제하지 않는다 (계약 · 정산은 사이트 밖). 위 크레딧 요금제와는 따로 센다.
 * list = 정가 (화면에서 줄을 그어 보이는 값), price = 먼저 계약하는 CARE_DEAL_SHOPS 곳에 받는 할인 값.
 * 그 수를 채우면 정가로 받는다: list 를 price 로 옮기고 list 를 지운다 (할인이 끝났는데 줄 그은 값을 남기지 않는다). price 가 없는 패키지는 값 자리에 CARE_ASK 를 보인다.
 * 항목 순서: 사람이 직접 하는 일(방문 촬영 · 인쇄 · 정보 수정)이 보이게 방문 촬영을 맨 앞에. base = 그 아래 패키지를 모두 포함한다는 줄. note = 항목 아래 작은 줄.
 */
export type CarePackage = { id: "light" | "standard" | "premium"; name: string; list?: number; price?: number; base?: string; items: readonly string[]; note?: string };
export const CARE_PACKAGES: readonly CarePackage[] = [
  {
    id: "light",
    name: "라이트",
    list: 450_000,
    price: 350_000,
    items: ["방문 촬영 1회 (첫 달)", "인스타 · 스레드 게시물 월 8건 (기획 · 제작 · 업로드)", "포스터 월 1장 (인쇄 · 배송 포함)", "네이버 플레이스 메뉴 · 가격 · 영업시간 수정 (수시)", "가격 · 글자 오류 시 무료 재인쇄"],
    note: "둘째 달부터 사장님이 보내 주신 사진 사용",
  },
  { id: "standard", name: "스탠다드", list: 850_000, price: 650_000, base: "라이트 구성 포함", items: ["방문 촬영 매월 1회", "릴스 4편", "블로그 글 4건", "리뷰 · 댓글 답글 초안 (수시)", "월말 리포트 1장"] },
  { id: "premium", name: "프리미엄", items: ["릴스 8편", "블로그 글 8건", "포스터 4장", "방문 촬영 매월 1회", "메타 광고 세팅과 운영 (광고비 별도)"] },
];
/** 할인 값으로 계약하는 가게 수 (먼저 계약한 순서) */
export const CARE_DEAL_SHOPS = 10;
/** 값을 적지 않는 패키지의 가격 자리 글 (신청서로 가는 링크) */
export const CARE_ASK = "상담 문의";
/** 패키지와 따로 값을 정하는 일 */
export const CARE_OPTIONS: readonly string[] = ["네이버 플레이스 초기 세팅 (1회)", "방문 촬영 추가", "메타 광고 운영"];
/** 350000 → "35만 원" */
export function fmtMan(won: number): string {
  return `${Math.round(won / 10_000)}만 원`;
}
/** 가장 싼 패키지 값 ("월 35만 원부터" 줄) */
export const CARE_FROM = Math.min(...CARE_PACKAGES.flatMap((p) => (p.price ? [p.price] : [])));
