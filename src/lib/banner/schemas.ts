/**
 * 배너 저장 API 의 요청 모양과 검사 (순수 함수 — 서버·브라우저 어디서나 씀).
 *
 * - POST /api/banner/copy             : 채택한 배너 문구(크기별·칸별) + 배경 사진 + 공지 저장
 * - POST /api/banner/conditions-short : P3-1 로 줄인 이벤트 조건 줄을 원장님이 확인하고 저장
 *
 * 화면에서 보낸 값은 믿지 않는다: 길이·형식·종류를 여기서 검사하고, 가게에 있는 이벤트·사진인지는 서버가 다시 본다.
 */

import { z } from "zod";
import { bannerSizeSchema, bannerTypeSchema, type BannerSize, type BannerType } from "@/lib/types";
import { isRealDate } from "./format";
import {
  BANNER_SIZE_SHORT_LABELS,
  CONDITION_LINE_MAX_CHARS,
  NOTICE_KINDS,
  NOTICE_TEXT_MAX_CHARS,
  allowedSlotIds,
  bannerSlotDef,
  type BannerSlotId,
} from "./spec";
import { cleanLine, graphemeLength, sameNumberTokens } from "./text";

/** 가게·이벤트·사진·생성 기록 id 모양 (Firestore 경로를 깨뜨리는 글자 막기) */
export const bannerIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, "id 형식이 올바르지 않아요.");

/** 새 공지 id (서버가 만든다). 예: "n_k3j9x2ab" */
export const NOTICE_ID_PATTERN = /^n_[a-z0-9]{8}$/;

// ── 공지 입력 ──

export const noticeFormSchema = z
  .object({
    kind: z.enum(NOTICE_KINDS),
    text: z
      .string()
      .max(500)
      .transform(cleanLine)
      .refine((t) => t.length > 0, "공지 내용을 써 주세요.")
      .refine((t) => graphemeLength(t) <= NOTICE_TEXT_MAX_CHARS, `공지 내용은 ${NOTICE_TEXT_MAX_CHARS}자까지 쓸 수 있어요.`),
    startDate: z.string().refine(isRealDate, "날짜를 다시 확인해 주세요.").nullable(),
    endDate: z.string().refine(isRealDate, "날짜를 다시 확인해 주세요.").nullable(),
  })
  .strict()
  .refine((n) => !n.startDate || !n.endDate || n.startDate <= n.endDate, "끝나는 날이 시작하는 날보다 빨라요.");
export type NoticeForm = z.infer<typeof noticeFormSchema>;

// ── 배너 문구 저장 ──

const slotInputSchema = z
  .object({
    text: z.string().max(300),
    /** AI 후보를 고른 경우 그 생성 기록 id (서버가 진짜 후보인지 다시 확인) */
    generationId: bannerIdSchema.nullable().optional(),
  })
  .strict();
export type SlotInput = z.infer<typeof slotInputSchema>;

export const saveBannerCopySchema = z
  .object({
    shopId: bannerIdSchema,
    bannerType: bannerTypeSchema,
    /** event: 이벤트 id, notice: 공지 id(새 공지면 비움), menuBoard: 비움 */
    targetId: bannerIdSchema.optional(),
    /** 배경 사진 id ("" = 사진 없음) */
    photoId: z.union([z.literal(""), bannerIdSchema]).default(""),
    /** notice 배너의 공지 (새 공지면 꼭, 고칠 때는 바꿀 때만) */
    notice: noticeFormSchema.optional(),
    /** 크기 → 칸 → 문구 */
    sizes: z.partialRecord(bannerSizeSchema, z.record(z.string().max(32), slotInputSchema)).default({}),
  })
  .strict();
export type SaveBannerCopyRequest = z.input<typeof saveBannerCopySchema>;
export type SaveBannerCopyInput = z.infer<typeof saveBannerCopySchema>;

export type CleanSlotTexts = Partial<Record<BannerSize, Partial<Record<BannerSlotId, { text: string; generationId: string | null }>>>>;

/**
 * 크기별·칸별 문구 검사: 이 배너 종류의 칸인지, 글자 수가 그 크기의 최대 이하인지.
 * 줄바꿈·제어 문자는 지우고, 빈 칸은 저장하지 않는다(템플릿이 기본 문구로 채움).
 * @returns 정리된 문구, 또는 원장님께 보여 줄 오류 문장
 */
export function cleanSlotTexts(
  bannerType: BannerType,
  sizes: SaveBannerCopyInput["sizes"],
): { ok: true; sizes: CleanSlotTexts } | { ok: false; message: string } {
  const allowed = allowedSlotIds(bannerType);
  const out: CleanSlotTexts = {};
  for (const [sizeKey, slots] of Object.entries(sizes)) {
    const size = sizeKey as BannerSize;
    for (const [slotId, input] of Object.entries(slots ?? {})) {
      const def = bannerSlotDef(slotId);
      if (!def || !allowed.includes(def.slotId)) {
        return { ok: false, message: "이 배너에 없는 글 칸이에요." };
      }
      const text = cleanLine(input.text);
      if (!text) continue;
      const max = def.maxChars[size];
      if (graphemeLength(text) > max) {
        return { ok: false, message: `${BANNER_SIZE_SHORT_LABELS[size]} 배너의 ${def.label}은(는) ${max}자까지 쓸 수 있어요.` };
      }
      out[size] = { ...out[size], [def.slotId]: { text, generationId: input.generationId ?? null } };
    }
  }
  return { ok: true, sizes: out };
}

// ── 조건 줄(P3-1) 저장 ──

export const saveConditionsShortSchema = z
  .object({
    shopId: bannerIdSchema,
    eventId: bannerIdSchema,
    /** 크기 → 줄인 조건 ("" 이면 그 크기의 줄인 조건을 지운다) */
    versions: z.partialRecord(bannerSizeSchema, z.string().max(300)),
  })
  .strict();
export type SaveConditionsShortRequest = z.input<typeof saveConditionsShortSchema>;

/** 조건을 줄여도 꼭 남아야 하는 말 (engine-prompts.md P3-1 "서버에서 확인할 것") */
export const RESTRICTION_WORDS = ["첫 방문", "신규", "중복", "불가", "한정", "선착순", "예약", "현장 결제"] as const;

const noSpace = (text: string) => text.replace(/\s+/g, "");

/** 원문에 있던 제한어 중 줄인 문장에서 빠진 것 */
export function missingRestrictionWords(original: string, short: string): string[] {
  const shortNoSpace = noSpace(short);
  return RESTRICTION_WORDS.filter((word) => noSpace(original).includes(noSpace(word)) && !shortNoSpace.includes(noSpace(word)));
}

/**
 * 줄인 조건 줄 하나 검사.
 * - 그 크기의 조건 줄 글자 수 이하
 * - 원문의 숫자(1인 1회, 20% …)가 개수까지 그대로
 * - 원문의 제한어(중복, 불가, 예약 …)가 빠지지 않음
 */
export function checkConditionsShort(
  original: string,
  short: string,
  size: BannerSize,
): { ok: true; text: string } | { ok: false; message: string } {
  const text = cleanLine(short);
  const label = `${BANNER_SIZE_SHORT_LABELS[size]} 배너의`;
  if (!text) return { ok: false, message: `${label} 조건 줄이 비어 있어요.` };
  const max = CONDITION_LINE_MAX_CHARS[size];
  if (graphemeLength(text) > max) return { ok: false, message: `${label} 조건 줄은 ${max}자까지 쓸 수 있어요.` };
  if (!sameNumberTokens(original, text)) {
    return { ok: false, message: `${label} 조건 줄의 숫자가 원래 조건과 달라요. 숫자는 그대로 두어야 해요.` };
  }
  const missing = missingRestrictionWords(original, text);
  if (missing.length > 0) {
    return { ok: false, message: `${label} 조건 줄에 "${missing.join(", ")}" 조건이 빠졌어요.` };
  }
  return { ok: true, text };
}
