/**
 * AI API(/api/ai/*)의 요청·응답 모양 (계약 파일).
 *
 * - 화면(모듈 B~G)은 이 타입으로 fetch 요청을 만들고 응답을 읽는다.
 * - 서버(모듈 A)는 아래 zod 스키마로 요청을 검사한다 (readJson(request, landingRequestSchema)).
 * - 모든 요청에 shopId 가 들어간다. 원장님은 자기 가게만, 매니저는 어느 가게든 (triggeredBy 는 서버가 정함).
 * - 모든 응답은 AiResult<T> 모양이다 (ok: true/false). 실패는 { ok: false, reason, message, remaining } —
 *   로그인·권한 오류(401/403)와 준비 중(501)도 같은 모양이다.
 *   서버는 src/lib/http.ts 의 handleAiRouteError(err) / aiErrorResponse() 로 만든다 (handleRouteError 를 쓰지 않음).
 *   HTTP 상태 코드:
 *     200 성공 · 400 입력 오류 · 401 로그인 필요 · 403 권한·요금제 · 404 없음
 *     429 횟수 초과 · 502 AI 호출 실패 · 501 준비 중
 */

import { z } from "zod";
import type {
  AiResult,
  InstagramTopic,
  P10Output,
  P1Output,
  P2Output,
  P3Output,
  P3_1Output,
  P4Output,
  P5IntroOutput,
  P5NewsOutput,
  P6Output,
  P7Output,
  P8Output,
  P9Output,
  P9Surface,
  QuotaRemaining,
} from "@/lib/ai/types";
import { bannerSizeSchema, bannerTypeSchema, noticeInputSchema } from "./banner";
import { yearMonthSchema, type P9Status, type PlanId } from "./common";
import type { FeatureId } from "./prompt";

const shopIdField = z.string().min(1);
/** 원장님 요청 칸 (서버가 200자로 자르고 태그 문자를 바꿈) */
const ownerRequestField = z.string().max(1000).optional();

// ── POST /api/ai/landing (P1) ──
export const landingRequestSchema = z.object({
  shopId: shopIdField,
  /** 없으면 가게의 templateId */
  templateId: z.string().optional(),
});
export type LandingRequest = z.infer<typeof landingRequestSchema>;
export type LandingResponse = AiResult<P1Output>;

// ── POST /api/ai/slot (P2) ──
export const slotRequestSchema = z.object({
  shopId: shopIdField,
  surface: z.enum(["landing", "banner"]),
  /** 랜딩: "hero.headline" 등, 배너: "title" 등 */
  slotId: z.string().min(1),
  /** 배너일 때만 */
  bannerType: bannerTypeSchema.optional(),
  size: bannerSizeSchema.optional(),
  /** 배너 대상 (event 면 이벤트 id) */
  targetId: z.string().optional(),
  /** notice 배너면 공지 입력 (P2 의 <notice_input>) */
  notice: noticeInputSchema.optional(),
  /** 지금 그 칸의 문구 */
  currentText: z.string().default(""),
  ownerRequest: ownerRequestField,
});
export type SlotRequest = z.input<typeof slotRequestSchema>;
export type SlotResponse = AiResult<P2Output>;

// ── POST /api/ai/banner (P3, 필요하면 P3-1 도 같이) ──
export const bannerAiRequestSchema = z.object({
  shopId: shopIdField,
  bannerType: bannerTypeSchema,
  /** event 배너면 이벤트 id */
  eventId: z.string().optional(),
  /** notice 배너면 확정된 공지 입력 */
  notice: noticeInputSchema.optional(),
  /** 만들 크기들 (한 번에 같은 세트로) */
  sizes: z.array(bannerSizeSchema).min(1).default(["square", "portrait", "story"]),
  /** notice 배너에 ctaLine 을 넣을지 */
  includeOptionalSlots: z.boolean().default(false),
  /**
   * copy = 배너 문구(P3) [+ 조건이 길면 P3-1 제안],
   * shortenConditions = 조건 줄 줄이기(P3-1)만
   */
  mode: z.enum(["copy", "shortenConditions"]).default("copy"),
  ownerRequest: ownerRequestField,
});
export type BannerAiRequest = z.input<typeof bannerAiRequestSchema>;
export interface BannerAiData {
  /** mode 가 shortenConditions 면 null */
  copy: P3Output | null;
  /** 조건 원문이 길어서 P3-1 을 부른 경우의 제안 (원장님이 확인하면 events[].conditionsShort 로 저장) */
  conditionsShortProposal: P3_1Output | null;
}
export type BannerAiResponse = AiResult<BannerAiData>;

// ── POST /api/ai/instagram (P4) ──
export const instagramRequestSchema = z.object({
  shopId: shopIdField,
  topic: z.enum(["eventPromo", "menuSpotlight", "spaceIntro", "seasonalTip", "notice"]),
  menuId: z.string().optional(),
  eventId: z.string().optional(),
  notice: noticeInputSchema.optional(),
  emojiPolicy: z.enum(["none", "light"]).default("light"),
  hashtagCount: z.number().int().min(1).max(30).default(5),
  ownerRequest: ownerRequestField,
});
export type InstagramRequest = z.input<typeof instagramRequestSchema>;
export interface InstagramData {
  draft: P4Output;
  /** 서버가 데이터 블록(혜택·조건·가게 정보·해시태그)을 붙여 조립한 캡션 */
  caption: string;
  /** 초안을 posts 에 저장했으면 그 id */
  postId: string | null;
}
export type InstagramResponse = AiResult<InstagramData>;
export type { InstagramTopic };

// ── POST /api/ai/place (P5) ──
export const placeRequestSchema = z.object({
  shopId: shopIdField,
  mode: z.enum(["intro", "news"]),
  /** news 일 때 */
  newsTopic: z.enum(["event", "notice"]).optional(),
  eventId: z.string().optional(),
  notice: noticeInputSchema.optional(),
  ownerRequest: ownerRequestField,
});
export type PlaceRequest = z.input<typeof placeRequestSchema>;
export type PlaceData =
  | { mode: "intro"; draft: P5IntroOutput; postId: string | null }
  | { mode: "news"; draft: P5NewsOutput; /** 데이터 블록을 붙인 본문 */ fullBody: string; postId: string | null };
export type PlaceResponse = AiResult<PlaceData>;

// ── POST /api/ai/events (P6) ──
export const eventIdeasRequestSchema = z.object({
  shopId: shopIdField,
  /** 기본은 다음 달 */
  yearMonth: yearMonthSchema.optional(),
  ownerRequest: ownerRequestField,
});
export type EventIdeasRequest = z.input<typeof eventIdeasRequestSchema>;
export interface EventIdeasData {
  ideas: P6Output;
  postId: string | null;
}
export type EventIdeasResponse = AiResult<EventIdeasData>;

// ── POST /api/ai/review-reply (P10) ──
export const reviewReplyRequestSchema = z.object({
  shopId: shopIdField,
  /** 손님 리뷰 원문 (서버가 닉네임·전화번호 모양을 지우고 1,000자로 자름) */
  reviewText: z.string().min(1).max(5000),
  ownerRequest: ownerRequestField,
});
export type ReviewReplyRequest = z.input<typeof reviewReplyRequestSchema>;
export interface ReviewReplyData {
  draft: P10Output;
  postId: string | null;
}
export type ReviewReplyResponse = AiResult<ReviewReplyData>;

// ── POST /api/ai/monthly-plan (P7) ──
export const monthlyPlanRequestSchema = z.object({
  shopId: shopIdField,
  yearMonth: yearMonthSchema,
  /** plan = 프리미엄 매니저, suggest = 스탠다드 주제 추천 */
  mode: z.enum(["plan", "suggest"]),
  /** 방문 메모를 가져올 방문 기록 id (plan 일 때) */
  visitId: z.string().optional(),
});
export type MonthlyPlanRequest = z.infer<typeof monthlyPlanRequestSchema>;
export type MonthlyPlanResponse = AiResult<P7Output>;

// ── POST /api/ai/monthly-report (P8) ──
export const monthlyReportRequestSchema = z.object({
  shopId: shopIdField,
  yearMonth: yearMonthSchema,
  /** 원장님이 알려 준 숫자 원문 */
  ownerNumbers: z.string().max(2000).optional(),
  /** 매니저 메모 (방문 때 해 드린 일 포함) */
  managerNotes: z.string().max(4000).optional(),
});
export type MonthlyReportRequest = z.input<typeof monthlyReportRequestSchema>;
export type MonthlyReportResponse = AiResult<P8Output>;

// ── POST /api/ai/check (P9 공개 전 검사) ──
export const checkRequestSchema = z.object({
  shopId: shopIdField,
  surface: z.enum(["landing", "banner", "instagram", "place", "reviewReply"]),
  /** surface 가 banner 면 배너 키, 게시물이면 post id 등 검사 대상 */
  targetId: z.string().optional(),
  /**
   * 검사할 문구. 비우면 서버가 저장된 "공개될 문구"를 모아 검사한다 (랜딩·배너).
   */
  copy: z
    .array(z.object({ path: z.string(), text: z.string(), source: z.enum(["ai", "owner"]) }))
    .optional(),
});
export type CheckRequest = z.input<typeof checkRequestSchema>;
export interface CheckData {
  /** 서버가 issue 를 걸러 다시 계산한 결과 */
  result: P9Output;
  /** 저장된 상태 (failed 면 코드 검사만 통과) */
  status: P9Status;
  surface: P9Surface;
}
export type CheckResponse = AiResult<CheckData>;

// ── GET /api/ai/quota?shopId= (남은 횟수) ──
export interface QuotaItem extends QuotaRemaining {
  /** 화면 표시용 이름. 예: "랜딩 전체 생성" */
  label: string;
  /** 이 요금제·사람이 이 기능을 쓸 수 있는지 */
  enabled: boolean;
}
export interface QuotaSummary {
  shopId: string;
  plan: PlanId;
  yearMonth: string;
  /** true 면 한도가 임시값 (화면에 "임시 한도" 표시) */
  placeholder: boolean;
  /** 원장님 몫 */
  owner: QuotaItem[];
  /** 프리미엄 매니저 제공량 (다른 요금제는 빈 배열) */
  manager: QuotaItem[];
  /** 횟수에 넣지 않는 실패·자동 재생성의 오늘 사용량 (하루 한도 20) */
  dailyRetry: { used: number; cap: number };
}
/** 실패 쪽은 다른 AI API 와 같은 AiResult 실패 모양 ({ ok: false, reason, message, remaining }) */
export type QuotaResponse = { ok: true; data: QuotaSummary } | Extract<AiResult<QuotaSummary>, { ok: false }>;

/** 기능 번호로 QuotaItem 찾기 (화면 도우미) */
export function findQuotaItem(summary: QuotaSummary, feature: FeatureId, actor: "owner" | "manager" = "owner") {
  return (actor === "owner" ? summary.owner : summary.manager).find((item) => item.feature === feature) ?? null;
}
