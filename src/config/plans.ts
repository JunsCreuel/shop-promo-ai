import type { FeatureId, PlanId } from "@/lib/types";

/**
 * 요금제 설정 (라이트 / 스탠다드 / 프리미엄).
 *
 * 가격: 라이트 59,000 / 스탠다드 79,000 / 프리미엄 400,000 (월, 2026-10-17 사용자 결정).
 * 가격은 모두 부가세 별도. 결제를 켤 때 실제 청구액(부가세 포함)을 따로 계산해야 한다.
 * 프리미엄: 월 40만 원, 최소 6개월(총 240만 원). 약정 없이 한 달 체험은 59만 원.
 *   포함: 첫 달 가게 페이지 제작, 월 1회 방문 점검·촬영, 홍보물 디자인 월 4개(1개당 수정 2회, 추가 1회 1만 원),
 *   인스타 월 8편, 플레이스 소식 월 4편, 월말 리포트, 가격·영업시간 변경 무제한. 이월 없음, 인쇄비 별도.
 *   방문 지역: 부산(출장비 무료)·울산·경남(방문 1회 10만 원). 그 밖은 상담.
 * 라이트·스탠다드는 AI 제작이라 저렴하게.
 * 생성 횟수 (2026-10-17 결정, 두 종류로만 센다):
 *   라이트 AI 제작 월 40회 · AI 사진(그림 생성·누끼) 월 10장 / 스탠다드 80회 · 12장 / 프리미엄 매니저 운영(300회 · 50장까지).
 *   기준: 다 써도 AI 비용이 요금(부가세 제외)의 약 10% 이하. 자동 디자인 미리보기(틀·색 바꾸기)는 세지 않는다.
 * ⚠️ 아래 기능별 QUOTAS 는 예전 개발용 임시값이다. 횟수 세는 기능을 다시 만들 때 위 두 종류로 바꾼다.
 *
 * 기능 표는 docs/design/engine-prompts.md "프롬프트 목록" 표 그대로다.
 * "(제안)" 이 붙은 칸은 아직 확정이 아니라서 proposal: true 로 표시한다.
 */

export interface PlanInfo {
  id: PlanId;
  /** 화면에 보이는 이름 */
  name: string;
  /** 한 줄 설명 */
  summary: string;
  /** 월 요금(원). 아직 정하지 않았으면 null → 화면에는 "준비 중" */
  monthlyPrice: number | null;
  /** 프리미엄 초기 세팅비(원). 정하지 않았으면 null */
  setupFee: number | null;
  /** 소개 화면에 보여 줄 특징 (숫자 없이) */
  highlights: string[];
  /** 매니저 방문 포함 여부 */
  includesManagerVisit: boolean;
  /**
   * 매니저가 "대신 수정하기"로 이 가게의 대시보드에 들어가 고칠 수 있는지.
   * mvp-spec 요금제 표 "매니저가 대신 수정": 라이트 —, 스탠다드 —, 프리미엄 ○
   * (false 인 요금제의 가게도 매니저가 관리자 화면에서 보는 것은 된다)
   */
  managerCanEdit: boolean;
}

export const PLANS: Record<PlanId, PlanInfo> = {
  lite: {
    id: "lite",
    name: "라이트",
    summary: "원장님이 AI로 직접 가게 페이지와 배너를 만들어요.",
    monthlyPrice: 59000,
    setupFee: null,
    highlights: [
      "가게 페이지(자체 주소) 1개, 템플릿 선택",
      "AI 제작 월 40회 · AI 사진 월 10장",
      "이벤트·공지·메뉴판 배너 만들기",
      "네이버 플레이스 소개글·소식 글",
    ],
    includesManagerVisit: false,
    managerCanEdit: false,
  },
  standard: {
    id: "standard",
    name: "스탠다드",
    summary: "라이트에 인스타그램 글, 이벤트 제안, 리뷰 답글까지.",
    monthlyPrice: 79000,
    setupFee: null,
    highlights: [
      "라이트의 모든 기능",
      "AI 제작 월 80회 · AI 사진 월 12장",
      "인스타그램 게시물 글",
      "이벤트 아이디어 제안, 리뷰 답글 초안",
    ],
    includesManagerVisit: false,
    managerCanEdit: false,
  },
  premium: {
    id: "premium",
    name: "프리미엄",
    summary: "매니저가 매달 한 번 매장에 방문해 직접 만들어 드려요. 6개월 이용 기준, 한 달 체험 59만 원.",
    monthlyPrice: 400000,
    setupFee: null, // 초기 세팅비 없음 (대신 최소 6개월). 한 달 체험 59만 원은 결제 기능을 만들 때 따로 넣는다
    highlights: [
      "첫 달 가게 페이지 제작 (촬영·입력 포함)",
      "월 1회 방문 점검·촬영",
      "홍보물 디자인 월 4개 (1개당 수정 2회)",
      "인스타 월 8편 · 플레이스 소식 월 4편",
      "월말 리포트",
      "가격·영업시간 변경 무제한",
    ],
    includesManagerVisit: true,
    managerCanEdit: true,
  },
};

export const PLAN_ORDER: PlanId[] = ["lite", "standard", "premium"];

/** 매니저가 이 요금제의 가게를 "대신 수정하기" 할 수 있는지 (프리미엄만) */
export function canManagerEditPlan(plan: PlanId): boolean {
  return PLANS[plan].managerCanEdit;
}

/** 가격 표시: 정하지 않았으면 "요금 준비 중" */
export function formatPlanPrice(plan: PlanInfo): string {
  if (plan.monthlyPrice === null) return "요금 준비 중";
  return `월 ${plan.monthlyPrice.toLocaleString("ko-KR")}원`;
}

// ─────────────────────────────────────────────────────────────
// 기능 표 (요금제 × 작업)
// ─────────────────────────────────────────────────────────────

export interface FeatureAccess {
  /** 원장님이 직접 쓸 수 있는지 */
  owner: boolean;
  /** 매니저가 이 가게를 대신해 쓸 수 있는지 */
  manager: boolean;
  /** 표에 "(제안)" 이 붙은 값이면 true (아직 확정 아님) */
  proposal: boolean;
  /** 문서 표의 원래 글 */
  note: string;
  /** 쓸 수 있는 방식이 정해진 경우. 예: 스탠다드 P7 은 suggest(주제 추천)만 */
  modes?: string[];
  /** 원장님이 쓸 수 있는 방식이 modes 보다 좁을 때만 적는다. 예: 프리미엄 P7 은 매니저 plan·suggest, 원장님 suggest */
  ownerModes?: string[];
}

export interface FeatureInfo {
  id: FeatureId;
  name: string;
  /** 생성 횟수에 넣는지 (P3-1, P9 는 넣지 않음) */
  counted: boolean;
  /** 횟수를 세는 단위 (화면 안내용) */
  unit: string;
}

export const FEATURES: Record<FeatureId, FeatureInfo> = {
  P1: { id: "P1", name: "랜딩 전체 생성", counted: true, unit: "버튼 1번" },
  P2: { id: "P2", name: "칸 다시 생성", counted: true, unit: "요청 1번" },
  P3: { id: "P3", name: "배너 생성", counted: true, unit: "배너 1세트" },
  "P3-1": { id: "P3-1", name: "이벤트 조건 줄 줄이기", counted: false, unit: "-" },
  P4: { id: "P4", name: "인스타그램 게시물", counted: true, unit: "게시물 1편" },
  P5: { id: "P5", name: "플레이스 글", counted: true, unit: "글 1편" },
  P6: { id: "P6", name: "이벤트 제안", counted: true, unit: "제안 1번(3안)" },
  P7: { id: "P7", name: "월간 계획", counted: true, unit: "월" },
  P8: { id: "P8", name: "월간 리포트", counted: true, unit: "월" },
  P9: { id: "P9", name: "공개 전 검사", counted: false, unit: "-" },
  P10: { id: "P10", name: "리뷰 답글", counted: true, unit: "리뷰 1건" },
};

const on = (note: string, extra: Partial<FeatureAccess> = {}): FeatureAccess => ({
  owner: true,
  manager: false,
  proposal: false,
  note,
  ...extra,
});
const off = (note: string, extra: Partial<FeatureAccess> = {}): FeatureAccess => ({
  owner: false,
  manager: false,
  proposal: false,
  note,
  ...extra,
});

/**
 * 요금제별 기능 표. engine-prompts.md "프롬프트 목록" 의 라이트·스탠다드·프리미엄 칸.
 * - 라이트·스탠다드: 원장님이 직접 쓴다 (manager: false — mvp-spec "매니저가 대신 수정"은 프리미엄만)
 * - 프리미엄: 매니저가 관리자 화면에서 P1~P6, P10 을 대신 돌리고, P7(월간 계획)·P8 은 매니저가 쓴다.
 *
 * ⚠️ 정하기 — 프리미엄 원장님의 P7 "주제 추천 모드":
 *   문서 표의 프리미엄 칸은 "사용(매니저)" 뿐이지만, 같은 문서에 "프리미엄 = 스탠다드 + …" 라고 되어 있다.
 *   더 비싼 요금제에서 스탠다드 기능이 빠지면 이상하므로, 원장님도 스탠다드처럼 suggest 모드만 쓰게 해 두었다.
 *   (월간 계획(plan 모드)은 매니저만.) 두 분이 "프리미엄 원장님은 P7 을 못 쓴다"로 정하면
 *   premium.P7 의 owner 를 false 로, OWNER_MONTHLY_QUOTAS.premium.P7 을 0 으로 바꾸세요.
 */
export const FEATURE_MATRIX: Record<PlanId, Record<FeatureId, FeatureAccess>> = {
  lite: {
    P1: on("사용"),
    P2: on("사용"),
    P3: on("사용"),
    "P3-1": on("사용"),
    P4: off("-(제안)", { proposal: true }),
    P5: on("소개글 + 소식 소량(제안)", { proposal: true }),
    P6: off("-"),
    P7: off("-"),
    P8: off("-"),
    P9: on("공개 전 자동"),
    P10: off("-"),
  },
  standard: {
    P1: on("사용"),
    P2: on("사용"),
    P3: on("사용"),
    "P3-1": on("사용"),
    P4: on("사용(제안)", { proposal: true }),
    P5: on("사용(제안)", { proposal: true }),
    P6: on("사용"),
    P7: on("주제 추천 모드(제안)", { proposal: true, modes: ["suggest"] }),
    P8: off("-"),
    P9: on("공개 전 자동"),
    P10: on("사용(제안)", { proposal: true }),
  },
  premium: {
    P1: on("사용(매니저 대행 가능)", { manager: true }),
    P2: on("사용", { manager: true }),
    P3: on("사용", { manager: true }),
    "P3-1": on("사용", { manager: true }),
    P4: on("사용", { manager: true }),
    P5: on("사용", { manager: true }),
    P6: on("사용", { manager: true }),
    P7: {
      owner: true, // 정하기 — 위 설명 참고 (스탠다드 기능 포함으로 해석)
      manager: true,
      proposal: true, // 원장님 suggest 모드가 스탠다드의 "(제안)" 칸에서 온 것이라 아직 확정 아님
      note: "사용(매니저) + 원장님 주제 추천 모드(스탠다드 포함, 정하기)",
      modes: ["plan", "suggest"],
      ownerModes: ["suggest"],
    },
    P8: { owner: false, manager: true, proposal: false, note: "사용(매니저)" },
    P9: on("자동 + 매니저 검토", { manager: true }),
    P10: on("사용(매니저 대행 가능)", { manager: true }),
  },
};

/** 이 요금제에서 이 사람(원장님/매니저)이 이 기능을 쓸 수 있는지 */
export function canUseFeature(plan: PlanId, feature: FeatureId, actor: "owner" | "manager"): boolean {
  return FEATURE_MATRIX[plan][feature][actor];
}

/**
 * 이 사람이 쓸 수 있는 방식 목록. 방식 구분이 없는 기능이면 null (모든 방식 가능).
 * 쓸 수 없는 기능이면 빈 배열. 예: modesFor("premium", "P7", "owner") → ["suggest"]
 */
export function modesFor(plan: PlanId, feature: FeatureId, actor: "owner" | "manager"): string[] | null {
  const access = FEATURE_MATRIX[plan][feature];
  if (!access[actor]) return [];
  if (actor === "owner" && access.ownerModes) return access.ownerModes;
  return access.modes ?? null;
}

// ─────────────────────────────────────────────────────────────
// 생성 횟수 (월 단위, 한국 시간)
// ─────────────────────────────────────────────────────────────

/**
 * 임시값 — 두 분이 정해서 바꾸세요.
 *
 * 아래 숫자는 개발·시험용으로 넣어 둔 값이다. 실제 요금제의 생성 횟수가 아니다.
 * 정해지면 숫자를 바꾸고 QUOTAS_ARE_PLACEHOLDERS 를 false 로 바꾼다.
 * (true 인 동안 화면은 "임시 한도"라고 표시한다.)
 */
export const QUOTAS_ARE_PLACEHOLDERS = true;

/** 생성 횟수를 세는 기능 (P3-1, P9 는 세지 않음) */
export type QuotaFeatureId = Exclude<FeatureId, "P3-1" | "P9">;
export const QUOTA_FEATURE_IDS: QuotaFeatureId[] = ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P10"];

export type QuotaTable = Record<QuotaFeatureId, number>;

/** 원장님 몫 (월). 기능 표에서 owner 가 false 인 칸은 0. — 임시값 — 두 분이 정해서 바꾸세요 */
export const OWNER_MONTHLY_QUOTAS: Record<PlanId, QuotaTable> = {
  lite: { P1: 3, P2: 30, P3: 10, P4: 0, P5: 4, P6: 0, P7: 0, P8: 0, P10: 0 },
  standard: { P1: 5, P2: 60, P3: 20, P4: 12, P5: 8, P6: 3, P7: 1, P8: 0, P10: 20 },
  premium: { P1: 5, P2: 60, P3: 20, P4: 12, P5: 8, P6: 3, P7: 1, P8: 0, P10: 20 }, // P7: 원장님 주제 추천 (정하기, 위 기능 표 설명)
};

/** 프리미엄 매니저 제공량 (월, 원장님 횟수와 따로 셈). — 임시값 — 두 분이 정해서 바꾸세요 */
export const MANAGER_MONTHLY_QUOTAS: Record<PlanId, QuotaTable> = {
  lite: { P1: 0, P2: 0, P3: 0, P4: 0, P5: 0, P6: 0, P7: 0, P8: 0, P10: 0 },
  standard: { P1: 0, P2: 0, P3: 0, P4: 0, P5: 0, P6: 0, P7: 0, P8: 0, P10: 0 },
  premium: { P1: 10, P2: 100, P3: 30, P4: 20, P5: 10, P6: 5, P7: 2, P8: 2, P10: 30 },
};

/**
 * 횟수에 넣지 않는 실패·자동 재생성은 가게당 하루 20회까지 (engine-prompts.md "셈 규칙").
 * 이 값은 문서에 정해진 값이다 (임시값 아님).
 */
export const DAILY_UNCOUNTED_RETRY_CAP = 20;

/** 이번 달 한도 */
export function monthlyQuotaFor(plan: PlanId, feature: QuotaFeatureId, actor: "owner" | "manager"): number {
  return actor === "owner" ? OWNER_MONTHLY_QUOTAS[plan][feature] : MANAGER_MONTHLY_QUOTAS[plan][feature];
}
