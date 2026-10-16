import { z } from "zod";
import { dateOnlySchema, planIdSchema } from "@/lib/types";
import { CHECKOUT_PURPOSES } from "./account";
import { CHECKOUT_ID_PATTERN, CUSTOMER_KEY_PATTERN } from "./ids";

/**
 * /api/billing/* 요청 본문 검사 (zod).
 * 금액·상태·역할 같은 값은 받지 않는다. 보내도 z.object 가 버린다 (금액은 언제나 서버 설정).
 */

/** Firestore 문서 id (영문·숫자·-_ 만, 128자까지) */
export const shopIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);

/** 제어 문자·보이지 않는 글자를 지우고 앞뒤 공백 정리 (한 줄) */
export function cleanLine(value: string): string {
  return value
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    .replace(/[​-‍⁠﻿‪-‮⁦-⁩]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const shopOnlyRequestSchema = z.object({ shopId: shopIdSchema });

export const checkoutRequestSchema = z
  .object({
    shopId: shopIdSchema,
    purpose: z.enum(CHECKOUT_PURPOSES),
    plan: planIdSchema.optional(),
  })
  .refine((v) => v.purpose !== "subscribe" || v.plan !== undefined, { message: "요금제를 골라 주세요.", path: ["plan"] });

export const confirmRequestSchema = z.object({
  shopId: shopIdSchema,
  checkoutId: z.string().regex(CHECKOUT_ID_PATTERN),
  customerKey: z.string().regex(CUSTOMER_KEY_PATTERN).optional(),
  /** 토스 일회용 인증 키 (최대 300자, 눈에 보이는 ASCII 만) */
  authKey: z
    .string()
    .regex(/^[\x21-\x7E]{1,300}$/)
    .optional(),
});

export const planChangeRequestSchema = z.object({ shopId: shopIdSchema, plan: planIdSchema });

export const manualActivateRequestSchema = z.object({
  shopId: shopIdSchema,
  plan: planIdSchema,
  /** 이용 마지막 날 (한국 날짜) */
  periodEnd: dateOnlySchema,
  note: z
    .string()
    .max(400)
    .transform(cleanLine)
    .pipe(z.string().max(200))
    .optional(),
});
