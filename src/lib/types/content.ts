import { z } from "zod";
import { bannerSizeSchema, bannerTypeSchema, noticeInputSchema } from "./banner";
import { adoptedTextSchema, isoDateTimeSchema, p9StatusSchema } from "./common";

/**
 * shops/{shopId}/content/{docId} — 채택된 문구 (손님에게 실제로 보이는 문구)
 * - content/landing : 랜딩페이지 칸별 문구
 * - content/banners : 배너 종류·대상·크기·칸별 문구
 *
 * AI 가 만든 "후보"는 generations 에, 원장님이 고른 "채택 문구"만 여기에 둔다.
 * source 가 "owner" 인 칸 = mvp-spec 의 editedFields (다시 생성해도 덮어쓰지 않는다).
 *
 * 주의: slotId 에 점(.)이 들어 있다 (예: "hero.headline").
 * Firestore 의 update("slots.hero.headline") 처럼 점 경로로 쓰면 안 되고,
 * db/content.ts 의 함수(FieldPath 사용)로만 저장한다.
 */

export const p9CheckStateSchema = z.object({
  status: p9StatusSchema.default("none"),
  checkedAt: isoDateTimeSchema.nullable().default(null),
  /** P9 결과를 저장한 생성 기록 id */
  generationId: z.string().nullable().default(null),
  /** 원장님이 "사실이에요"로 확인해 해제한 이슈 (path + quote 로 만든 키) */
  confirmedIssueKeys: z.array(z.string()).default([]),
});
export type P9CheckState = z.infer<typeof p9CheckStateSchema>;

export const landingContentSchema = z.object({
  /** 이 문구를 만들 때의 템플릿 */
  templateId: z.string().nullable().default(null),
  /** slotId → 채택 문구 */
  slots: z.record(z.string(), adoptedTextSchema).default({}),
  p9: p9CheckStateSchema.prefault({}),
  updatedAt: isoDateTimeSchema,
});
export type LandingContent = z.infer<typeof landingContentSchema>;

export const bannerCopyEntrySchema = z.object({
  bannerType: bannerTypeSchema,
  /** event 배너면 이벤트 id, menuBoard 면 "menuBoard", notice 면 공지 id */
  targetId: z.string().min(1),
  /** 배경으로 쓸 사진 id (없으면 "") */
  photoId: z.string().default(""),
  /** notice 배너의 확정된 공지 입력 */
  notice: noticeInputSchema.nullable().default(null),
  /** 크기 → (slotId → 채택 문구) */
  sizes: z.partialRecord(bannerSizeSchema, z.record(z.string(), adoptedTextSchema)).default({}),
  p9: p9CheckStateSchema.prefault({}),
  updatedAt: isoDateTimeSchema,
});
export type BannerCopyEntry = z.infer<typeof bannerCopyEntrySchema>;

export const bannersContentSchema = z.object({
  /** bannerKey(bannerType, targetId) → 배너 문구 */
  banners: z.record(z.string(), bannerCopyEntrySchema).default({}),
  updatedAt: isoDateTimeSchema,
});
export type BannersContent = z.infer<typeof bannersContentSchema>;
