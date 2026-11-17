/**
 * 크레딧 요금제 (2026-10-28 꾸러미형으로 재조정, CLAUDE.md "요금제 결정"). 화면·서버가 같이 쓴다.
 * 사장님은 배너를 한 달 1~2장만 만든다 (사용자 판단) → "배너 몇 장"이 아니라 한 달 홍보 꾸러미(배너 + 카드뉴스 + 블로그 + 수정)로 나눈다.
 * 크레딧은 속으로 한 통으로 세고(어느 것에 써도 됨), 화면에는 꾸러미 개수로 보여 준다. 한 장만 필요하면 건당 구매(SINGLE_PURCHASES).
 * 요금은 부가세 포함 표기 (2026-11-12 사용자 결정: 캔바·미리캔버스·망고보드가 모두 부가세 포함이라, 별도 표기면 더 비싸 보임).
 * 가격 (2026-11-12 재조정, 경쟁사 비교 + 원가율): 라이트 4,900 · 스탠다드 9,900(캔바 Pro 수준) · 프로 19,900.
 * 다 썼을 때 마진(부가세·결제 수수료 3.3% 빼고, 100크레딧 원가 최대 84원) 최소 약 70% 가 되게 크레딧을 맞춤.
 * 2026-11-17 전체 렌더 방식에 맞춰 다시 조정 (사용자 결정 "B 로 하고 수정 횟수 줄이는 걸로"): 시안 4장은 코드 밑그림, 고른 1장만 렌더
 * (배너 1장 원가 약 290원). 수정은 그림을 다시 그리는 것이라 1번 약 220원 → 가격은 그대로 두고 꾸러미의 수정 횟수를 줄임
 * (라이트 6→3 · 스탠다드 14→5 · 프로 28→10 · 건당 화면용 3→2 · 인쇄용 5→3), 수정 1번 크레딧 100→150 (원가에 비례, 크레딧은 한 통이라
 * 싸게 두면 수정에 다 써서 원가가 넘침). 꾸러미대로 썼을 때 마진 라이트 71 · 스탠다드 68 · 프로 68 · 건당 71~77%.
 * 추가 크레딧은 요금제보다 크레딧 단가가 비싸게 (싸면 "스탠다드 + 추가"가 프로보다 이득이라 프로로 올릴 이유가 없어짐).
 * 결제는 아직 붙이지 않았다 (요금제 화면은 "준비 중").
 */

export type CreditPlan = "free" | "lite" | "standard" | "pro";

/**
 * 작업별 크레딧 (2026-10-23 사용자 지시로 100 단위: 예전 1크레딧 = 지금 100크레딧).
 * 새 디자인 200 = 분석 + (그 디자인의 첫 설계·첫 사진은 무료 쿠폰)
 * image = 사진 1장(카드뉴스 장 사진·말로 고치기 새 사진), imageSet = 사진 다시 만들기 시안 4장 (2026-10-26, 원가 약 250원)
 * edit = 수정 1번 150 (2026-11-17, 전체 렌더에서는 수정이 다시 그리기라 약 220원)
 */
export const CREDIT_COST = { analyze: 200, design: 100, image: 100, imageSet: 150, edit: 150, upscale: 100, research: 200, cards: 200, rewrite: 100, blog: 200, review: 100, finish: 100 } as const;
/** 크레딧 숫자 표시 (4000 → 4,000) */
export function fmtCredits(n: number): string {
  return n.toLocaleString("ko-KR");
}
export type CreditAction = keyof typeof CREDIT_COST;

/** 카드뉴스 한 세트: 글 + 표지 사진 200, 내용 장(표지·마무리 뺀 장)마다 AI 사진 100 */
export function cardsCost(count: number): number {
  return CREDIT_COST.cards + CREDIT_COST.image * Math.max(0, count - 2);
}
/** 한 달 꾸러미 (크레딧을 이만큼 쓰면 나오는 양. 크레딧은 한 통이라 다른 것에 써도 된다) */
export type Bundle = { banners: number; cards: number; blogs: number; edits: number };
export function bundleCredits(b: Bundle): number {
  return b.banners * CREDIT_COST.analyze + b.cards * cardsCost(6) + b.blogs * CREDIT_COST.blog + b.edits * CREDIT_COST.edit;
}
export function bundleLines(b: Bundle): string[] {
  return [b.banners && `배너·포스터 ${b.banners}장`, b.cards && `인스타 카드뉴스 ${b.cards}세트`, b.blogs && `블로그 글 ${b.blogs}편`, b.edits && `수정·다시 만들기 ${b.edits}번`].filter((x): x is string => Boolean(x));
}

export type PlanCard = {
  id: CreditPlan;
  name: string;
  /** 월 요금(원). 체험은 0 */
  price: number;
  /** 한 달에 받는 크레딧 (체험은 가입 때 한 번) */
  credits: number;
  /** 이 정도 만들 수 있어요 (한 줄) */
  example: string;
  /** 한 달 꾸러미 */
  bundle: Bundle;
  /** 고를 수 있는 디자인 스타일: auto = AI 추천만, guide = 가이드·트렌디 스타일, all = 전체 + 매장 배너형 */
  styles: "auto" | "guide" | "all";
  /** 고를 수 있는 크기: xbanner = X배너만 */
  sizes: "xbanner" | "all";
  quality: string;
  keep: string;
  rollover: string;
  /** 추가 1,000크레딧 가격 (없으면 null) */
  topUp: number | null;
  extra: string;
};

export const PLAN_CARDS: PlanCard[] = [
  { id: "free", name: "무료 체험", price: 0, credits: 200, example: "배너 1장 (시안 4장)", bundle: { banners: 1, cards: 0, blogs: 0, edits: 0 }, styles: "auto", sizes: "xbanner", quality: "미리보기 (워터마크)", keep: "7일", rollover: "—", topUp: null, extra: "—" },
  { id: "lite", name: "라이트", price: 4900, credits: 850, example: "배너 2장 + 수정 3번", bundle: { banners: 2, cards: 0, blogs: 0, edits: 3 }, styles: "guide", sizes: "all", quality: "화면용 PNG", keep: "최근 30개", rollover: "—", topUp: null, extra: "—" },
  // 추가 1,000크레딧 (2026-11-17): 요금제 크레딧이 줄어 예전 3,900 · 3,500 이면 요금제보다 싸져서 올림 (스탠다드 크레딧 단가 약 4.2원 · 프로 약 4.2원보다 비싸게, 수정에 다 써도 마진 약 70%)
  { id: "standard", name: "스탠다드", price: 9900, credits: 2350, example: "배너 3장 + 카드뉴스 1세트 + 블로그 2편", bundle: { banners: 3, cards: 1, blogs: 2, edits: 5 }, styles: "all", sizes: "all", quality: "인쇄용 고화질", keep: "무제한", rollover: "다음 달까지", topUp: 5900, extra: "카드뉴스 + 블로그 + 시장 조사" },
  { id: "pro", name: "프로", price: 19900, credits: 4700, example: "배너 6장 + 카드뉴스 2세트 + 블로그 4편", bundle: { banners: 6, cards: 2, blogs: 4, edits: 10 }, styles: "all", sizes: "all", quality: "인쇄용 고화질", keep: "무제한", rollover: "다음 달까지", topUp: 5500, extra: "카드뉴스 + 블로그 + 시장 조사" },
];

/**
 * 건당 구매 (2026-10-28 사용자 결정 "건당 구매도 두자", 화면용·인쇄용 두 가지). 배너 1장 = 시안 4장 + 수정 몇 번.
 * 결제는 아직 없음. 사면 그 크레딧을 받는다 (카드뉴스·블로그는 구독 전용).
 */
export const SINGLE_PURCHASES = [
  { id: "single_screen", name: "배너 1장 · 화면용", price: 2900, credits: 500, lines: ["시안 4장", "수정 2번", "화면용 PNG"] },
  { id: "single_print", name: "배너 1장 · 인쇄용", price: 4900, credits: 750, lines: ["시안 4장", "수정 3번", "인쇄용 고화질"] },
] as const;

export function planCard(id: CreditPlan): PlanCard {
  return PLAN_CARDS.find((p) => p.id === id) ?? PLAN_CARDS[0];
}

/** 크레딧 쓰는 곳 (요금제 화면 표) */
export const CREDIT_USES: { label: string; credits: number }[] = [
  { label: "새 디자인 만들기 (시안 4장 + 고른 시안 마무리 렌더 1번)", credits: 200 },
  { label: "마무리 렌더 다시 (다른 시안·제목·글꼴로 바꾼 뒤)", credits: 100 },
  { label: "사진 다시 만들기 (시안 4장)", credits: 150 },
  { label: "매장 배너형 다시 설계 (설계 + 사진 시안 4장)", credits: 250 },
  { label: "말로 고치기 (글·색·위치)", credits: CREDIT_COST.edit },
  { label: "디자인 검수 (새 디자인마다 한 번은 무료, 다시 검수할 때)", credits: 100 },
  { label: "말로 고치기 + 새 사진", credits: CREDIT_COST.edit + CREDIT_COST.image },
  { label: "인쇄용 고화질 (사진 1장 처음 한 번, 스탠다드·프로 전용)", credits: 100 },
  { label: "시장 조사 (요청에 평균 가격·시장 조사·다른 가게 참고, 스탠다드·프로 전용)", credits: 200 },
  { label: "인스타 카드뉴스 한 세트 (글 + 표지 사진 200, 내용 장마다 사진 100 · 6장 600, 스탠다드·프로 전용)", credits: 600 },
  { label: "카드뉴스 한 장 문구 다시 쓰기 (더 짧게·자세히·재밌게)", credits: 100 },
  { label: "블로그 글 한 편 (제목 후보·소제목·사진 자리·해시태그, 스탠다드·프로 전용)", credits: 200 },
  { label: "편집기에서 직접 고치기 · 이미지 저장", credits: 0 },
];

/** 화면에 보내는 내 크레딧 상태 */
export type CreditStatus = { plan: CreditPlan; balance: number; unlimited: boolean };

/** 요금제에서 고를 수 있는 디자인 스타일인지 (auto = AI 추천, shop = 매장 배너형, 나머지 = 가이드 스타일) */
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
  return plan === "standard" || plan === "pro";
}

/** 라이트는 화면용 PNG 만 (인쇄 크기 JPG·고화질은 스탠다드부터) */
export function screenOnly(plan: CreditPlan): boolean {
  return plan === "lite";
}

/** 무료 체험은 미리보기에 워터마크 (화면·내려받기) */
export function watermarkOn(plan: CreditPlan): boolean {
  return plan === "free";
}

/** 인스타 카드뉴스를 만들 수 있는 요금제 */
export function cardsAllowed(plan: CreditPlan): boolean {
  return plan === "standard" || plan === "pro";
}

/** 블로그 글 자동 작성을 쓸 수 있는 요금제 */
export function blogAllowed(plan: CreditPlan): boolean {
  return plan === "standard" || plan === "pro";
}

/** 시장 조사(웹 검색으로 평균 가격·다른 가게 짜임새)를 쓸 수 있는 요금제 */
export function researchAllowed(plan: CreditPlan): boolean {
  return plan === "standard" || plan === "pro";
}
