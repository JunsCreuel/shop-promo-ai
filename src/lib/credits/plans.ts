/**
 * 크레딧 요금제 (2026-10-26 재조정, CLAUDE.md "요금제 결정"). 화면·서버가 같이 쓴다.
 * 라이트는 맛보기, 스탠다드가 주력 (요금 2배에 크레딧 5배, 라이트는 추가 구매 없음).
 * 새 디자인 = AI 시안 4장(Seedream 4.5) + AI 검수. AI 이미지 1장 값이 힉스필드 같은 급 요금제보다 비싸지 않게 맞춤.
 * 요금은 모두 부가세 별도. 결제는 아직 붙이지 않았다 (요금제 화면은 "준비 중").
 */

export type CreditPlan = "free" | "lite" | "standard" | "pro";

/**
 * 작업별 크레딧 (2026-10-23 사용자 지시로 100 단위: 예전 1크레딧 = 지금 100크레딧).
 * 새 디자인 200 = 분석 + (그 디자인의 첫 설계·첫 사진은 무료 쿠폰)
 * image = 사진 1장(카드뉴스 장 사진·말로 고치기 새 사진), imageSet = 사진 다시 만들기 시안 4장 (2026-10-26, 원가 약 250원)
 */
export const CREDIT_COST = { analyze: 200, design: 100, image: 100, imageSet: 150, edit: 100, upscale: 100, research: 200, cards: 200, rewrite: 100, blog: 200, review: 100 } as const;
/** 크레딧 숫자 표시 (4000 → 4,000) */
export function fmtCredits(n: number): string {
  return n.toLocaleString("ko-KR");
}
export type CreditAction = keyof typeof CREDIT_COST;

/** 카드뉴스 한 세트: 글 + 표지 사진 200, 내용 장(표지·마무리 뺀 장)마다 AI 사진 100 */
export function cardsCost(count: number): number {
  return CREDIT_COST.cards + CREDIT_COST.image * Math.max(0, count - 2);
}
/** 새 디자인(배너) 한 장 값 (요금표 "배너 1장당") */
export function perDesignWon(p: { price: number; credits: number }): number {
  return p.price ? Math.round(p.price / (p.credits / CREDIT_COST.analyze) / 10) * 10 : 0;
}

export type PlanCard = {
  id: CreditPlan;
  name: string;
  /** 월 요금(원). 체험은 0 */
  price: number;
  /** 한 달에 받는 크레딧 (체험은 가입 때 한 번) */
  credits: number;
  /** 이 정도 만들 수 있어요 */
  example: string;
  /** 고를 수 있는 디자인 스타일: auto = AI 추천만, guide = 가이드·트렌디 스타일, all = 전체 + 매장 배너형 */
  styles: "auto" | "guide" | "all";
  /** 고를 수 있는 크기: xbanner = X배너만 */
  sizes: "xbanner" | "all";
  quality: string;
  keep: string;
  rollover: string;
  /** 추가 2,000크레딧 가격 (없으면 null) */
  topUp: number | null;
  extra: string;
};

export const PLAN_CARDS: PlanCard[] = [
  { id: "free", name: "무료 체험", price: 0, credits: 200, example: "배너 1장 (시안 4장)", styles: "auto", sizes: "xbanner", quality: "미리보기 (워터마크)", keep: "7일", rollover: "—", topUp: null, extra: "—" },
  { id: "lite", name: "라이트", price: 19000, credits: 2000, example: "배너 10장 (시안 40장)", styles: "guide", sizes: "all", quality: "화면용 PNG", keep: "최근 30개", rollover: "—", topUp: null, extra: "—" },
  { id: "standard", name: "스탠다드", price: 39000, credits: 10000, example: "배너 20장 + 카드뉴스 6세트 + 수정 20번", styles: "all", sizes: "all", quality: "인쇄용 고화질", keep: "무제한", rollover: "다음 달까지", topUp: 8900, extra: "카드뉴스" },
  { id: "pro", name: "프로", price: 79000, credits: 30000, example: "배너 60장 + 카드뉴스 20세트 + 블로그 20편", styles: "all", sizes: "all", quality: "인쇄용 고화질", keep: "무제한", rollover: "다음 달까지", topUp: 8500, extra: "카드뉴스 + 블로그" },
];

export function planCard(id: CreditPlan): PlanCard {
  return PLAN_CARDS.find((p) => p.id === id) ?? PLAN_CARDS[0];
}

/** 크레딧 쓰는 곳 (요금제 화면 표) */
export const CREDIT_USES: { label: string; credits: number }[] = [
  { label: "새 디자인 만들기 (디자인 + 사진 시안 4장 + 디자인 검수)", credits: 200 },
  { label: "사진 다시 만들기 (시안 4장)", credits: 150 },
  { label: "매장 배너형 다시 설계 (설계 + 사진 시안 4장)", credits: 250 },
  { label: "말로 고치기 (글·색·위치)", credits: 100 },
  { label: "디자인 검수 (새 디자인마다 한 번은 무료, 다시 검수할 때)", credits: 100 },
  { label: "말로 고치기 + 새 사진", credits: 200 },
  { label: "인쇄용 고화질 (사진 1장 처음 한 번, 스탠다드·프로 전용)", credits: 100 },
  { label: "시장 조사 (요청에 평균 가격·시장 조사·다른 가게 참고, 스탠다드·프로 전용)", credits: 200 },
  { label: "인스타 카드뉴스 한 세트 (글 + 표지 사진 200, 내용 장마다 사진 100 · 6장 600, 스탠다드·프로 전용)", credits: 600 },
  { label: "카드뉴스 한 장 문구 다시 쓰기 (더 짧게·자세히·재밌게)", credits: 100 },
  { label: "블로그 글 한 편 (제목 후보·소제목·사진 자리·해시태그, 프로 전용)", credits: 200 },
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
  return plan === "pro";
}

/** 시장 조사(웹 검색으로 평균 가격·다른 가게 짜임새)를 쓸 수 있는 요금제 */
export function researchAllowed(plan: CreditPlan): boolean {
  return plan === "standard" || plan === "pro";
}
