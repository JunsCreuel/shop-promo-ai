/**
 * /api/landing/* 요청·응답 모양 (zod 스키마 + 타입). 화면과 서버가 같이 쓴다.
 *
 * 모든 요청에 shopId 가 들어가지만, 서버는 이 값을 믿지 않고
 * assertCanEditShop(로그인한 사람, shopId) 로 주인(또는 프리미엄 가게의 매니저)인지 다시 확인한다.
 * 잘못된 요청은 400, 다른 사이트에서 온 요청은 403, JSON 이 아니면 415 (readJson).
 */
import { z } from "zod";
import { HEX_COLOR_PATTERN } from "./colors";
import { TEMPLATE_DESIGN_IDS } from "./registry";

/** 가게·생성 기록 id: Firestore 자동 id 나 "example-shop" 같은 모양 */
const docIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/, "id 모양이 올바르지 않아요.");

/** 칸 id: "hero.headline", "menu.m_ab12cd34.intro" 같은 모양 */
const slotIdSchema = z
  .string()
  .min(1)
  .max(160)
  .regex(/^[A-Za-z0-9_.-]+$/, "칸 id 모양이 올바르지 않아요.");

/** 칸 문구 원문 (서버가 제어 문자를 지우고 칸의 글자 수를 다시 센다) */
const slotTextSchema = z.string().max(500);

export const templateRequestSchema = z.object({
  shopId: docIdSchema,
  templateId: z.enum(TEMPLATE_DESIGN_IDS),
});
export type TemplateRequest = z.infer<typeof templateRequestSchema>;

const hexColorSchema = z.string().regex(HEX_COLOR_PATTERN, "색은 #RRGGBB 모양이어야 해요.");

export const colorsRequestSchema = z.object({
  shopId: docIdSchema,
  /** null = 템플릿 기본 색으로 */
  brandColors: z.object({ primary: hexColorSchema, accent: hexColorSchema }).nullable(),
});
export type ColorsRequest = z.infer<typeof colorsRequestSchema>;

/** AI 후보(또는 공개 전 검사의 제안) 고르기. 서버가 그 생성 기록에 정말 있는 문구인지 확인한다. */
export const adoptRequestSchema = z.object({
  shopId: docIdSchema,
  generationId: docIdSchema,
  picks: z
    .array(z.object({ slotId: slotIdSchema, text: slotTextSchema }))
    .min(1)
    .max(80),
});
export type AdoptRequest = z.infer<typeof adoptRequestSchema>;

/** 원장님이 직접 고치기 (text 가 비어 있으면 그 칸을 비움) */
export const slotEditRequestSchema = z.object({
  shopId: docIdSchema,
  slotId: slotIdSchema,
  text: slotTextSchema,
});
export type SlotEditRequest = z.infer<typeof slotEditRequestSchema>;

/** p9IssueKey(path, quote) 모양 */
const issueKeySchema = z.string().min(3).max(800);

export const publishRequestSchema = z.object({
  shopId: docIdSchema,
  /** POST /api/ai/check 가 돌려준 generationId (P9 생성 기록) */
  checkGenerationId: docIdSchema,
  /** 원장님이 "사실이에요"로 확인한 block 이슈 */
  confirmIssueKeys: z.array(issueKeySchema).max(50).default([]),
});
export type PublishRequest = z.input<typeof publishRequestSchema>;

export const unpublishRequestSchema = z.object({ shopId: docIdSchema });
export type UnpublishRequest = z.infer<typeof unpublishRequestSchema>;
