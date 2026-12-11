import { z } from "zod";
import { noticeInputSchema } from "./banner";
import { isoDateTimeSchema, triggeredBySchema, yearMonthSchema } from "./common";
import { eventBenefitTypeSchema } from "./shop";

/**
 * shops/{shopId}/posts/{id} — 인스타그램·플레이스 글, 리뷰 답글, 이벤트 제안 초안.
 * kind 에 따라 content 모양이 다르다 (아래 각 스키마).
 * 게시(posted)는 원장님(프리미엄은 매니저와 원장님)이 확인한 뒤에만 한다. 자동 게시 없음.
 */

export const POST_KINDS = [
  "instagram",
  "placeIntro",
  "placeNews",
  "reviewReply",
  "eventIdeas",
] as const;
export const postKindSchema = z.enum(POST_KINDS);
export type PostKind = z.infer<typeof postKindSchema>;

export const POST_KIND_LABELS: Record<PostKind, string> = {
  instagram: "인스타그램 게시물",
  placeIntro: "플레이스 소개글",
  placeNews: "플레이스 소식",
  reviewReply: "리뷰 답글",
  eventIdeas: "이벤트 제안",
};

/** draft = 초안, approved = 확인 완료(게시 대기), posted = 게시함, archived = 보관 */
export const POST_STATUSES = ["draft", "approved", "posted", "archived"] as const;
export const postStatusSchema = z.enum(POST_STATUSES);
export type PostStatus = z.infer<typeof postStatusSchema>;

const postBase = {
  id: z.string().min(1),
  status: postStatusSchema.default("draft"),
  /** 목록에 보일 제목 */
  title: z.string().default(""),
  /** 만든 AI 생성 기록 id (직접 쓴 글이면 null) */
  generationId: z.string().nullable().default(null),
  createdByUid: z.string().default(""),
  triggeredBy: triggeredBySchema,
  /** 프리미엄 월간 계획에서 나온 글이면 그 위치 */
  monthlyRef: z
    .object({ yearMonth: yearMonthSchema, itemKey: z.string() })
    .nullable()
    .default(null),
  postedAt: isoDateTimeSchema.nullable().default(null),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
};

export const instagramPostSchema = z.object({
  ...postBase,
  kind: z.literal("instagram"),
  content: z.object({
    topic: z.enum(["eventPromo", "menuSpotlight", "spaceIntro", "seasonalTip", "notice"]),
    menuId: z.string().default(""),
    eventId: z.string().default(""),
    notice: noticeInputSchema.nullable().default(null),
    hook: z.string(),
    body: z.string(),
    bookingGuide: z.string(),
    hashtags: z.array(z.string()).default([]),
    imageText: z.array(z.string()).default([]),
    chosenImageText: z.string().default(""),
    photoSuggestions: z
      .array(z.object({ photoId: z.string(), description: z.string() }))
      .default([]),
    /** 서버가 데이터 블록까지 붙여 조립한 최종 캡션 (게시 시점에 다시 조립) */
    caption: z.string().default(""),
  }),
});

export const placeIntroPostSchema = z.object({
  ...postBase,
  kind: z.literal("placeIntro"),
  content: z.object({
    introText: z.string(),
    placeKeywords: z.array(z.string()).default([]),
  }),
});

export const placeNewsPostSchema = z.object({
  ...postBase,
  kind: z.literal("placeNews"),
  content: z.object({
    newsTopic: z.enum(["event", "notice"]),
    eventId: z.string().default(""),
    notice: noticeInputSchema.nullable().default(null),
    title: z.string(),
    body: z.string(),
    /** 서버가 이벤트·공지 블록을 붙여 조립한 최종 본문 */
    fullBody: z.string().default(""),
  }),
});

export const reviewReplyPostSchema = z.object({
  ...postBase,
  kind: z.literal("reviewReply"),
  content: z.object({
    /** 개인정보를 지운 리뷰 원문 */
    reviewText: z.string(),
    sentiment: z.enum(["positive", "mixed", "negative"]),
    candidates: z.array(z.string()).default([]),
    chosenText: z.string().default(""),
    ownerNote: z.string().default(""),
    /** 불만 리뷰는 원장님이 읽었다고 확인해야 게시 버튼이 열린다 */
    ownerReadConfirmed: z.boolean().default(false),
  }),
});

export const eventIdeasPostSchema = z.object({
  ...postBase,
  kind: z.literal("eventIdeas"),
  content: z.object({
    yearMonth: yearMonthSchema,
    ideas: z
      .array(
        z.object({
          name: z.string(),
          target: z.string(),
          benefitType: eventBenefitTypeSchema,
          linkedMenuIds: z.array(z.string()).default([]),
          conditionDraft: z.string(),
          ownerDecides: z.array(z.string()).default([]),
          promoLine: z.string(),
          timingReason: z.string(),
        }),
      )
      .default([]),
    /** 원장님이 고른 안 (이벤트로 옮긴 경우) */
    chosenIndex: z.number().int().nullable().default(null),
    /** 고른 안으로 만든 이벤트 id */
    createdEventId: z.string().nullable().default(null),
  }),
});

export const postSchema = z.discriminatedUnion("kind", [
  instagramPostSchema,
  placeIntroPostSchema,
  placeNewsPostSchema,
  reviewReplyPostSchema,
  eventIdeasPostSchema,
]);
export type Post = z.infer<typeof postSchema>;
export type PostInput = z.input<typeof postSchema>;
/** kind 별로 나눠서 Omit 하는 도우미 (그냥 Omit 하면 kind 구분이 사라진다) */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** 새 글을 만들 때 넣는 값 (id, 시각은 저장할 때 채움) */
export type NewPostInput = DistributiveOmit<PostInput, "id" | "createdAt" | "updatedAt">;
export type InstagramPost = z.infer<typeof instagramPostSchema>;
export type PlaceIntroPost = z.infer<typeof placeIntroPostSchema>;
export type PlaceNewsPost = z.infer<typeof placeNewsPostSchema>;
export type ReviewReplyPost = z.infer<typeof reviewReplyPostSchema>;
export type EventIdeasPost = z.infer<typeof eventIdeasPostSchema>;
