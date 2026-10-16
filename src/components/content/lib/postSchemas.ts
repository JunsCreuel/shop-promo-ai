import { z } from "zod";
import { INSTAGRAM_TOPICS } from "@/lib/ai/types";
import { eventBenefitTypeSchema, postKindSchema, postStatusSchema, yearMonthSchema, type PostKind } from "@/lib/types";
import { cleanHashtagList, isRealDate, normalizeForPaste, oneLine } from "./captions";
import { NOTICE_KIND_OPTIONS } from "./labels";

/**
 * 글 초안 API(/api/posts) 의 요청 모양과 검사 (순수 — 서버가 검사하고, 화면은 타입만 씀).
 *
 * 화면에서 보낸 값은 믿지 않는다:
 * - 모든 글은 제어 문자·보이지 않는 글자를 지우고 길이를 제한한다.
 * - id 는 영문·숫자·_- 만 (Firestore 경로를 깨뜨리는 글자 막기).
 * - 가게에 실제로 있는 이벤트·메뉴·사진인지, 생성 기록이 진짜인지는 서버(route)가 다시 본다.
 * - 캡션·소식 본문 조립(혜택·기간 블록)은 서버가 가게 데이터로 한다. 화면이 보낸 조립 결과는 받지 않는다.
 */

/** 영문·숫자·_- 1~128자 */
export const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, "id 형식이 올바르지 않아요.");
const optionalIdSchema = z.union([z.literal(""), idSchema]).default("");

/** 한 줄 글: 정리한 뒤 max 글자까지 */
function line(max: number) {
  return z
    .string()
    .max(max * 4)
    .transform((v) => oneLine(v.normalize("NFC")))
    .pipe(z.string().max(max, `${max}자까지 쓸 수 있어요.`));
}

/** 여러 줄 글: 정리한 뒤 max 글자까지 */
function multiline(max: number) {
  return z
    .string()
    .max(max * 4)
    .transform((v) => normalizeForPaste(v.normalize("NFC")))
    .pipe(z.string().max(max, `${max}자까지 쓸 수 있어요.`));
}

const dateSchema = z.string().refine(isRealDate, "날짜를 다시 확인해 주세요.");

/** 공지 입력 (원장님이 확정한 공지) */
export const noticeFormSchema = z
  .object({
    kind: z.enum(NOTICE_KIND_OPTIONS),
    text: line(200).refine((t) => t.length > 0, "공지 내용을 써 주세요."),
    startDate: dateSchema.nullable().default(null),
    endDate: dateSchema.nullable().default(null),
  })
  .strict()
  .refine((n) => !n.startDate || !n.endDate || n.startDate <= n.endDate, "끝나는 날이 시작하는 날보다 빨라요.");
export type NoticeForm = z.infer<typeof noticeFormSchema>;

const hashtagsSchema = z
  .array(z.string().max(100))
  .max(30)
  .transform((tags) => cleanHashtagList(tags).map((t) => t.slice(0, 50)));

export const instagramContentSchema = z
  .object({
    topic: z.enum(INSTAGRAM_TOPICS),
    menuId: optionalIdSchema,
    eventId: optionalIdSchema,
    notice: noticeFormSchema.nullable().default(null),
    hook: line(80),
    body: multiline(2000),
    bookingGuide: line(200).default(""),
    hashtags: hashtagsSchema.default([]),
    imageText: z.array(line(40)).max(5).default([]),
    chosenImageText: line(40).default(""),
    photoSuggestions: z
      .array(z.object({ photoId: optionalIdSchema, description: line(200) }).strict())
      .max(5)
      .default([]),
  })
  .strict()
  .refine((c) => c.hook.length > 0 || c.body.length > 0, "첫 줄이나 본문을 써 주세요.");

export const placeIntroContentSchema = z
  .object({
    introText: multiline(2000).refine((t) => t.length > 0, "소개글을 써 주세요."),
    placeKeywords: z
      .array(line(30).transform((k) => k.replace(/\s+/g, "")))
      .max(10)
      .transform((list) => [...new Set(list.filter(Boolean))])
      .default([]),
  })
  .strict();

export const placeNewsContentSchema = z
  .object({
    newsTopic: z.enum(["event", "notice"]),
    eventId: optionalIdSchema,
    notice: noticeFormSchema.nullable().default(null),
    title: line(100),
    body: multiline(3000).refine((t) => t.length > 0, "본문을 써 주세요."),
  })
  .strict();

export const reviewReplyContentSchema = z
  .object({
    reviewText: multiline(1000).refine((t) => t.length > 0, "리뷰 원문을 붙여 넣어 주세요."),
    sentiment: z.enum(["positive", "mixed", "negative"]),
    candidates: z.array(multiline(500)).max(5).default([]),
    chosenText: multiline(500).default(""),
    ownerNote: line(300).default(""),
    ownerReadConfirmed: z.boolean().default(false),
  })
  .strict();

const eventIdeaSchema = z
  .object({
    name: line(50),
    target: line(200),
    benefitType: eventBenefitTypeSchema,
    linkedMenuIds: z.array(idSchema).max(20).default([]),
    conditionDraft: multiline(500),
    ownerDecides: z.array(line(200)).max(10).default([]),
    promoLine: line(80),
    timingReason: multiline(500),
  })
  .strict();

export const eventIdeasContentSchema = z
  .object({
    yearMonth: yearMonthSchema,
    ideas: z.array(eventIdeaSchema).min(1).max(5),
    chosenIndex: z.number().int().min(0).max(4).nullable().default(null),
  })
  .strict()
  .refine((c) => c.chosenIndex === null || c.chosenIndex < c.ideas.length, "고른 안이 목록에 없어요.");

/** kind → 화면이 보낼 수 있는 content 검사 */
export const CONTENT_SCHEMAS = {
  instagram: instagramContentSchema,
  placeIntro: placeIntroContentSchema,
  placeNews: placeNewsContentSchema,
  reviewReply: reviewReplyContentSchema,
  eventIdeas: eventIdeasContentSchema,
} as const satisfies Record<PostKind, z.ZodType>;

export type ContentInputOf<K extends PostKind> = z.input<(typeof CONTENT_SCHEMAS)[K]>;
export type ContentOf<K extends PostKind> = z.output<(typeof CONTENT_SCHEMAS)[K]>;

const titleSchema = line(60).optional();

// ── POST /api/posts (새 초안 저장) ──
export const createPostSchema = z
  .object({
    shopId: idSchema,
    kind: postKindSchema,
    title: titleSchema,
    /** AI 로 만든 글이면 그 생성 기록 id (서버가 이 가게의 같은 종류 기록인지 확인) */
    generationId: idSchema.nullable().default(null),
    /** kind 에 맞는 모양인지는 서버가 CONTENT_SCHEMAS 로 다시 검사 */
    content: z.unknown(),
  })
  .strict();
export type CreatePostRequest = { shopId: string; title?: string; generationId?: string | null } & {
  [K in PostKind]: { kind: K; content: ContentInputOf<K> };
}[PostKind];

// ── PATCH /api/posts/[postId] (고치기·상태 바꾸기) ──
export const updatePostSchema = z
  .object({
    shopId: idSchema,
    title: titleSchema,
    status: postStatusSchema.optional(),
    content: z.unknown().optional(),
  })
  .strict()
  .refine((b) => b.title !== undefined || b.status !== undefined || b.content !== undefined, "바꿀 내용이 없어요.");
export type UpdatePostRequest<K extends PostKind = PostKind> = {
  shopId: string;
  title?: string;
  status?: z.infer<typeof postStatusSchema>;
  content?: ContentInputOf<K>;
};

// ── GET /api/posts?shopId=&kind=&limit= ──
export const listPostsQuerySchema = z
  .object({
    shopId: idSchema,
    kind: postKindSchema.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(30),
  })
  .strict();
