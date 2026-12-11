/**
 * AI 생성 엔진의 공용 타입 (계약 파일).
 * 기준 문서: docs/design/engine-prompts.md
 *
 * - 이 파일은 모듈 A(AI 엔진)가 구현할 때 따르는 "모양"이다. 다른 모듈은 이 타입으로 화면을 만든다.
 * - 모듈 A 는 필드를 "추가"할 수 있지만, 있는 필드의 이름·뜻을 바꾸면 다른 모듈이 깨진다.
 * - 출력 타입(P1Output 등)은 문서의 "출력 JSON 스키마"와 한 글자도 다르지 않게 맞춘다.
 */

import type { BannerSize, BannerType, NoticeInput } from "@/lib/types/banner";
import type { CopySource, PlanId, TriggeredBy } from "@/lib/types/common";
import type { CopySlotConfig } from "@/lib/types/copy";
import type { FeatureId } from "@/lib/types/prompt";
import type { BookingChannel, EventBenefitType, PhotoKind } from "@/lib/types/shop";
import type { VisitNotes } from "@/lib/types/visit";

export type { Effort, FeatureId, PromptId } from "@/lib/types/prompt";
export type { CopySlotConfig } from "@/lib/types/copy";

/** 실제 Claude API 를 부를 때 쓰는 모델 (engine-prompts.md "호출 설정") */
export const AI_MODEL = "claude-opus-5-5";

/** 거절(refusal) 대비 서버 측 fallback 베타 이름 */
export const AI_FALLBACK_BETA = "server-side-fallback-2026-07-01";

// ─────────────────────────────────────────────────────────────
// 1) 문구용 가게 데이터 (<shop_data>)
//    shops 문서에서 문구에 필요한 것만 골라 키 순서를 고정한 JSON.
//    가격·소요 시간·전화번호·링크·상세 주소·브랜드 색·메모는 넣지 않는다.
// ─────────────────────────────────────────────────────────────

export interface PromptShopData {
  name: string;
  category: string;
  region: {
    city: string;
    district: string;
    neighborhood: string;
    station: string;
    stationExit: string;
    landmark: string;
    searchNames: string[];
  };
  intro: string;
  strengths: string[];
  firstVisitFacts: {
    membershipPolicy: string;
    careBy: string;
    afterCare: string;
    amenities: string;
    menWelcome: string;
  };
  menus: Array<{
    id: string;
    name: string;
    description: string;
    isSignature: boolean;
    /** 가격이 입력되어 있는지만 (값은 넣지 않음) */
    hasPrice: boolean;
    /** 소요 시간이 입력되어 있는지만 */
    hasDuration: boolean;
  }>;
  events: Array<{
    id: string;
    title: string;
    benefitText: string;
    conditions: string;
    target: string;
    /** "YYYY-MM-DD", 없으면 "" */
    startDate: string;
    endDate: string;
    active: boolean;
  }>;
  hours: { summary: string };
  parking: string;
  booking: { channel: BookingChannel; hasPhone: boolean };
  instagram: { hasAccount: boolean };
  mood: string;
  avoidWords: string[];
  photos: Array<{ id: string; kind: PhotoKind; note: string }>;
}

/** P9 전용 사실 확인용 데이터 (<shop_data_full>): 가격·소요 시간·영업시간 원문까지 들어간다. */
export interface PromptShopDataFull extends Omit<PromptShopData, "menus" | "hours"> {
  menus: Array<
    PromptShopData["menus"][number] & { price: number | null; durationMin: number | null }
  >;
  hours: { summary: string; text: string };
}

// ─────────────────────────────────────────────────────────────
// 2) 작업별 params 와 출력 (engine-prompts.md 의 JSON 스키마 그대로)
// ─────────────────────────────────────────────────────────────

/** 자동 재생성 때 넣는 탈락 이유 (<repair_reasons>) */
export interface RepairReason {
  /** 예: "slots[0].candidates[1]" */
  path: string;
  rejected: string;
  reason: string;
}

/** 이미 정해진 칸 (<locked_copy>, <nearby_copy>) */
export interface LockedCopy {
  slotId: string;
  text: string;
  /** 배너일 때만 */
  size?: BannerSize;
}

// P1 랜딩페이지 문구 전체 생성
export interface P1Params {
  templateId: string;
  /** editedFields(원장님이 고친 칸)는 서버가 미리 뺀다 */
  slots: CopySlotConfig[];
}
export interface P1Output {
  slots: Array<{ slotId: string; candidates: string[] }>;
  missingInfo: Array<{ slotId: string; needed: string }>;
}

// P2 칸 하나 다시 생성
export interface P2Params {
  surface: "landing" | "banner";
  /** 랜딩이면 "" */
  bannerType: BannerType | "";
  size: BannerSize | "";
  season: string;
  slot: CopySlotConfig;
  count: number;
}
export interface P2Output {
  candidates: string[];
  notApplied: string;
  missingInfo: string[];
}

// P3 배너 문구 생성
export interface P3Params {
  bannerType: BannerType;
  /** "YYYY-MM-DD" */
  today: string;
  /** 예: "가을". 없으면 "" */
  season: string;
  sizes: Array<{ size: BannerSize; slots: CopySlotConfig[] }>;
}
export interface P3Output {
  sizes: Array<{ size: BannerSize; slots: Array<{ slotId: string; candidates: string[] }> }>;
  recommendedPhotoId: string;
  notApplied: string;
}

// P3-1 이벤트 조건 줄 줄이기
export interface P3_1Params {
  sizes: Array<{ size: BannerSize; maxChars: number }>;
}
export interface P3_1Output {
  versions: Array<{
    size: BannerSize;
    text: string;
    keptAllConditions: boolean;
    droppedParts: string[];
  }>;
}

// P4 인스타그램 게시물
export const INSTAGRAM_TOPICS = [
  "eventPromo",
  "menuSpotlight",
  "spaceIntro",
  "seasonalTip",
  "notice",
] as const;
export type InstagramTopic = (typeof INSTAGRAM_TOPICS)[number];
export interface P4Params {
  topic: InstagramTopic;
  today: string;
  season: string;
  hashtagCount: number;
  emojiPolicy: "none" | "light";
}
export interface P4Output {
  hook: string;
  body: string;
  bookingGuide: string;
  hashtags: string[];
  imageText: string[];
  photoSuggestions: Array<{ photoId: string; description: string }>;
  missingInfo: string[];
  notApplied: string;
}

// P5 네이버 플레이스 글
export interface P5IntroParams {
  mode: "intro";
  maxChars: number;
  keywordCount: number;
}
export interface P5NewsParams {
  mode: "news";
  newsTopic: "event" | "notice";
  titleMaxChars: number;
  bodyMaxChars: number;
}
export interface P5IntroOutput {
  introText: string;
  placeKeywords: string[];
  keywordsUsed: string[];
  missingInfo: string[];
  notApplied: string;
}
export interface P5NewsOutput {
  title: string;
  body: string;
  keywordsUsed: string[];
  missingInfo: string[];
  notApplied: string;
}

// P6 이벤트 아이디어 제안
export interface CalendarEntry {
  date: string;
  name: string;
  kind: "holiday" | "season" | "commerce";
}
export interface P6Params {
  today: string;
  /** 기본은 다음 달 */
  yearMonth: string;
  season: string;
  calendar: CalendarEntry[];
}
export interface P6Idea {
  name: string;
  target: string;
  benefitType: EventBenefitType;
  linkedMenuIds: string[];
  conditionDraft: string;
  ownerDecides: string[];
  promoLine: string;
  timingReason: string;
}
export interface P6Output {
  ideas: P6Idea[];
  notApplied: string;
}

// P7 월간 콘텐츠 계획
export interface P7Params {
  mode: "plan" | "suggest";
  year: number;
  month: number;
  calendarWeeks: Array<{
    weekIndex: number;
    startDate: string;
    endDate: string;
    holidays: string[];
  }>;
  quota: { instagramPosts: number; banners: number; placeNews: number };
}
export interface P7InstagramPost {
  suggestedDate: string;
  topic: InstagramTopic;
  format: "feed" | "carousel" | "reels";
  doer: "manager" | "owner";
  detail: string;
  menuId: string;
  eventId: string;
  noticeText: string;
  photoId: string;
  photoNeeded: string;
}
export interface P7Banner {
  bannerType: BannerType;
  reason: string;
  detail: string;
  neededBy: string;
  eventId: string;
  noticeText: string;
}
export interface P7PlaceNews {
  suggestedDate: string;
  topic: "event" | "notice";
  detail: string;
  eventId: string;
  noticeText: string;
}
export interface P7Output {
  monthGoal: { goal: string; reason: string };
  setupTasks: string[];
  weeks: Array<{
    weekIndex: number;
    theme: string;
    instagramPosts: P7InstagramPost[];
    banners: P7Banner[];
    placeNews: P7PlaceNews[];
  }>;
  ownerAsks: string[];
  checkMetrics: string[];
  nextVisitChecks: string[];
}
/** P7 의 <visit_notes> 입력 (매니저 방문 메모) */
export type P7VisitNotes = VisitNotes;

// P8 월간 리포트
export interface P8Params {
  yearMonth: string;
  managerName: string;
  ownerTitle: string;
}
export interface P8DoneSummary {
  counts: { instagramPosts: number; banners: number; placeNews: number; landingUpdates: number };
  items: Array<{ date: string; kind: string; title: string }>;
}
export interface P8Output {
  kakaoMessage: string;
  nextMonthSuggestions: Array<{ title: string; why: string; ownerAction: string }>;
  numbersUsed: string[];
}

// P9 공개 전 품질 검사
export const P9_SURFACES = ["landing", "banner", "instagram", "place", "reviewReply"] as const;
export type P9Surface = (typeof P9_SURFACES)[number];
export interface P9Params {
  surface: P9Surface;
  copyPaths: string[];
}
export interface P9CopyItem {
  /** 예: "hero.headline", "faq1.answer" */
  path: string;
  text: string;
  source: CopySource;
}
export const P9_ISSUE_TYPES = [
  "unsupportedFact",
  "numberExpression",
  "unconditionalOffer",
  "medicalClaim",
  "avoidWordVariant",
  "toneMismatch",
  "instructionLeak",
] as const;
export type P9IssueType = (typeof P9_ISSUE_TYPES)[number];
export interface P9Issue {
  path: string;
  issueType: P9IssueType;
  severity: "block" | "warn";
  quote: string;
  reason: string;
  suggestion: string;
}
export interface P9Output {
  verdict: "pass" | "warn" | "block";
  issues: P9Issue[];
}

// P10 리뷰 답글 초안
export interface P10Params {
  count: number;
  maxChars: number;
}
export interface P10Output {
  sentiment: "positive" | "mixed" | "negative";
  candidates: string[];
  ownerNote: string;
  notApplied: string;
}

/** 프롬프트 번호 → params 타입 */
export interface PromptParamsMap {
  P1: P1Params;
  P2: P2Params;
  P3: P3Params;
  "P3-1": P3_1Params;
  P4: P4Params;
  "P5.intro": P5IntroParams;
  "P5.news": P5NewsParams;
  P6: P6Params;
  P7: P7Params;
  P8: P8Params;
  P9: P9Params;
  P10: P10Params;
}

/** 프롬프트 번호 → 출력 타입 */
export interface PromptOutputMap {
  P1: P1Output;
  P2: P2Output;
  P3: P3Output;
  "P3-1": P3_1Output;
  P4: P4Output;
  "P5.intro": P5IntroOutput;
  "P5.news": P5NewsOutput;
  P6: P6Output;
  P7: P7Output;
  P8: P8Output;
  P9: P9Output;
  P10: P10Output;
}

// ─────────────────────────────────────────────────────────────
// 3) 결과 모양 (모든 AI API 가 같은 모양으로 돌려준다)
// ─────────────────────────────────────────────────────────────

/** AI 를 실제로 부르는지(live), 가짜 결과인지(mock) */
export type AiRunMode = "mock" | "live";

/** 실패 이유. 화면은 reason 으로 분기하고 message 를 원장님께 보여 준다. */
export type AiFailureReason =
  | "unauthorized" // 로그인 필요
  | "forbidden" // 이 가게를 다룰 권한 없음
  | "not_found" // 가게·이벤트 등을 찾을 수 없음
  | "invalid_request" // 입력값 오류
  | "plan_not_allowed" // 요금제에서 쓸 수 없는 기능
  | "subscription_inactive" // 구독이 끝났거나 결제 전
  | "quota_exceeded" // 이번 달 생성 횟수를 다 씀
  | "daily_retry_cap" // 횟수에 안 들어가는 실패·재생성이 하루 한도(20회)를 넘음
  | "rate_limited" // 너무 자주 눌렀음 (사용자별 분당·시간당 한도) — 모듈 A 추가
  | "busy" // 같은 가게·같은 기능을 이미 만드는 중 (동시에 두 번 눌러 횟수가 새지 않게) — 모듈 A 추가
  | "missing_data" // 근거 데이터가 없어 부를 수 없음 (missingInfo 참고)
  | "api_error" // Claude API 오류·시간 초과
  | "max_tokens" // 끝까지 나오지 않음
  | "refusal" // 거절됨 (fallback 뒤에도)
  | "no_text"
  | "invalid_json"
  | "schema_mismatch" // 칸 id·크기·개수가 요청과 다름
  | "checks_failed" // 서버 검사에서 후보가 모두 탈락
  | "not_implemented" // 아직 만들지 않은 기능 (501)
  | "internal_error"; // 예상하지 못한 서버 오류 (500)

/** 남은 생성 횟수 (한 기능, 한 사람 종류 기준) */
export interface QuotaRemaining {
  feature: FeatureId;
  /** owner = 원장님 몫, manager = 프리미엄 매니저 제공량 */
  actor: "owner" | "manager";
  /** 이번 달 한도. 0 이면 이 요금제에서 쓸 수 없음 */
  limit: number;
  used: number;
  remaining: number;
  /** "YYYY-MM" (한국 시간) */
  yearMonth: string;
  /** 한도가 아직 임시값이면 true (src/config/plans.ts 의 QUOTAS_ARE_PLACEHOLDERS) */
  placeholder: boolean;
}

export type AiResult<T> =
  | {
      ok: true;
      data: T;
      /** 저장된 생성 기록 id (shops/{shopId}/generations/{id}). 저장하지 않는 작업이면 null */
      generationId: string | null;
      remaining: QuotaRemaining | null;
      /** 서버 검사 경고 (저장은 됨) */
      warnings: string[];
      mode: AiRunMode;
    }
  | {
      ok: false;
      reason: AiFailureReason;
      /** 원장님께 그대로 보여 줄 한국어 문장 */
      message: string;
      remaining: QuotaRemaining | null;
      /** reason 이 missing_data 일 때 원장님이 입력할 것 */
      missingInfo?: string[];
    };

/** runPrompt 같은 저수준 호출의 결과 (모듈 A 내부용) */
export type RunPromptResult<T> =
  | { ok: true; data: T; aiUsageId: string }
  | {
      ok: false;
      reason: "api_error" | "max_tokens" | "refusal" | "no_text" | "invalid_json";
      aiUsageId: string;
    };

/** 모든 AI 호출에 같이 넘기는 실행 정보 */
export interface AiCallContext {
  shopId: string;
  plan: PlanId;
  triggeredBy: TriggeredBy;
  /** 버튼을 누른 사람 uid (system 이면 "") */
  actorUid: string;
  /** 자동 재생성이면 원래 aiUsage id */
  retryOf?: string;
  repairRound?: number;
}

// ─────────────────────────────────────────────────────────────
// 4) 서버 코드 검사 결과 (src/lib/checks, 모듈 A)
// ─────────────────────────────────────────────────────────────

export type ServerCheckKind =
  | "length"
  | "count"
  | "number"
  | "numberWord"
  | "priceLevel"
  | "avoidWord"
  | "bannedClaim"
  | "unconditionalOffer"
  | "regionGuess"
  | "bookingRoute"
  | "placeholder"
  | "contact"
  | "needsCheck"
  | "format"
  | "duplicate";

export interface ServerCheckFinding {
  /** 문구 위치. 예: "hero.headline", "sizes[square].title[1]" */
  path: string;
  kind: ServerCheckKind;
  /** remove = 후보 제거, warn = 경고만 (P9 로 넘김) */
  action: "remove" | "warn";
  text: string;
  /** 원장님께 보여 줄 수 있는 이유 */
  reason: string;
}

/**
 * POST /api/ai/check 응답 data 에 모듈 A 가 더한 필드 (계약의 CheckData 에 덧붙음).
 * serverFindings: P9 전에 서버 코드 검사가 찾은 것 (글자 수·형식처럼 P9 issue 로 못 바꾸는 것 포함)
 */
export interface CheckDataExtras {
  serverFindings: ServerCheckFinding[];
  /** 검증에서 버린 P9 issue 수 (path 가 없거나 quote 가 글에 없음) */
  droppedIssues: number;
}

/** 배너·공지 입력 (API 요청에서 재사용) */
export type { NoticeInput };
