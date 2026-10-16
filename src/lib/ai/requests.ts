import { z } from "zod";
import { bannerSizeSchema, noticeInputSchema } from "@/lib/types";
import {
  bannerAiRequestSchema,
  checkRequestSchema,
  eventIdeasRequestSchema,
  instagramRequestSchema,
  landingRequestSchema,
  monthlyPlanRequestSchema,
  monthlyReportRequestSchema,
  placeRequestSchema,
  reviewReplyRequestSchema,
  slotRequestSchema,
} from "@/lib/types/api";

/**
 * AI API 요청을 더 엄격하게 검사하는 스키마 (모듈 A).
 * 계약(src/lib/types/api.ts)의 스키마를 넓히지 않고 길이·형식만 더 좁힌다 (extend).
 * - id 는 영문·숫자·_- 만 (Firestore 경로를 바꾸는 "/" 같은 글자를 막는다)
 * - 글은 길이를 제한하고, 제어 문자는 태그에 넣을 때 sanitizeForTag 가 지운다
 */

/** 문서 id 모양: 영문·숫자·_- 1~128자 */
export const idField = z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/, "id 형식이 올바르지 않아요.");
const slotIdField = z.string().min(1).max(120).regex(/^[A-Za-z0-9._-]+$/, "칸 id 형식이 올바르지 않아요.");
const ownerRequest = z.string().max(1000).optional();
const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null);

/** 공지 입력: 길이 제한 */
export const strictNoticeSchema = noticeInputSchema.extend({
  kind: z.string().trim().min(1).max(30),
  text: z.string().trim().min(1).max(500),
  startDate: dateField,
  endDate: dateField,
});

export const landingRequestStrict = landingRequestSchema.extend({
  shopId: idField,
  templateId: z.string().min(1).max(60).regex(/^[A-Za-z0-9_-]+$/).optional(),
});

export const slotRequestStrict = slotRequestSchema.extend({
  shopId: idField,
  slotId: slotIdField,
  targetId: idField.optional(),
  notice: strictNoticeSchema.optional(),
  currentText: z.string().max(1000).default(""),
  ownerRequest,
});

export const bannerAiRequestStrict = bannerAiRequestSchema.extend({
  shopId: idField,
  eventId: idField.optional(),
  notice: strictNoticeSchema.optional(),
  sizes: z.array(bannerSizeSchema).min(1).max(3).default(["square", "portrait", "story"]),
  ownerRequest,
});

export const instagramRequestStrict = instagramRequestSchema.extend({
  shopId: idField,
  menuId: idField.optional(),
  eventId: idField.optional(),
  notice: strictNoticeSchema.optional(),
  hashtagCount: z.number().int().min(1).max(30).default(5),
  ownerRequest,
});

export const placeRequestStrict = placeRequestSchema.extend({
  shopId: idField,
  eventId: idField.optional(),
  notice: strictNoticeSchema.optional(),
  ownerRequest,
});

export const eventIdeasRequestStrict = eventIdeasRequestSchema.extend({ shopId: idField, ownerRequest });

export const reviewReplyRequestStrict = reviewReplyRequestSchema.extend({
  shopId: idField,
  reviewText: z.string().trim().min(1).max(5000),
  ownerRequest,
});

export const monthlyPlanRequestStrict = monthlyPlanRequestSchema.extend({ shopId: idField, visitId: idField.optional() });

export const monthlyReportRequestStrict = monthlyReportRequestSchema.extend({
  shopId: idField,
  ownerNumbers: z.string().max(2000).optional(),
  managerNotes: z.string().max(4000).optional(),
});

/** 공개 전 검사: 문구는 최대 120개, 한 문구 2,000자 */
export const checkRequestStrict = checkRequestSchema.extend({
  shopId: idField,
  targetId: z.string().min(1).max(200).regex(/^[A-Za-z0-9_.-]+$/).optional(),
  copy: z
    .array(
      z.object({
        path: z.string().min(1).max(120).regex(/^[A-Za-z0-9_.[\]-]+$/),
        text: z.string().max(2000),
        source: z.enum(["ai", "owner"]),
      }),
    )
    .min(1)
    .max(120)
    .optional(),
});

/** GET /api/ai/quota?shopId= */
export const quotaQuerySchema = z.object({ shopId: idField });
