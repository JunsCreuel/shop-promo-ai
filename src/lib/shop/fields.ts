import { z } from "zod";
import { validateSlug } from "@/lib/db/slugs";
import { withJosa } from "./korean";
import { SHOP_TEXT_LIMITS } from "./limits";
import { cleanText, hasDigit } from "./sanitize";

/**
 * 입력 칸 하나하나의 zod 검사 도구 (화면·서버가 같이 씀).
 * 모든 글 칸은 cleanText() 로 정리한 뒤 길이를 검사한다. 오류 문장은 원장님께 그대로 보여 줄 수 있는 한국어.
 */

/** 정리하기 전 글은 이 배수까지만 받는다 (터무니없이 긴 값으로 서버를 괴롭히지 못하게). */
const RAW_SLACK = 4;

interface TextOptions {
  multiline?: boolean;
  required?: boolean;
}

/** 글 칸. 예: text("가게 이름", 40, { required: true }) */
export function text(label: string, max: number, options: TextOptions = {}) {
  const { multiline = false, required = false } = options;
  const tooLong = `${withJosa(label, "은/는")} ${max}자 이하로 적어 주세요.`;
  let checked = z.string().max(max, { error: tooLong });
  if (required) checked = checked.min(1, { error: `${withJosa(label, "을/를")} 적어 주세요.` });
  return z
    .string({ error: `${withJosa(label, "을/를")} 확인해 주세요.` })
    .max(max * RAW_SLACK + 200, { error: tooLong })
    .transform((value) => cleanText(value, { multiline }))
    .pipe(checked);
}

/** 글 목록 칸 (장점, 검색 이름, 쓰지 않을 말). 빈 칸은 빼고, 같은 말은 하나만 남긴다. */
export function textList(label: string, itemMax: number, countMax: number) {
  return z
    .array(z.string().max(itemMax * RAW_SLACK + 200), { error: `${withJosa(label, "을/를")} 확인해 주세요.` })
    .max(countMax * 2, { error: `${withJosa(label, "은/는")} ${countMax}개까지 적을 수 있어요.` })
    .transform((items) => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of items) {
        const cleaned = cleanText(item);
        const key = cleaned.toLowerCase().replace(/\s+/g, "");
        if (!cleaned || seen.has(key)) continue;
        seen.add(key);
        out.push(cleaned);
      }
      return out;
    })
    .pipe(
      z
        .array(z.string().max(itemMax, { error: `${label} 하나는 ${itemMax}자 이하로 적어 주세요.` }))
        .max(countMax, { error: `${withJosa(label, "은/는")} ${countMax}개까지 적을 수 있어요.` }),
    );
}

/** 숫자 없이 써야 하는 칸 (영업시간 요약: AI 가 숫자를 옮기지 않게) */
export function textWithoutDigits(label: string, max: number) {
  return text(label, max).refine((value) => !hasDigit(value), {
    error: `${withJosa(label, "은/는")} 숫자 없이 적어 주세요. (숫자가 든 시간은 위 칸에 적어 주세요)`,
  });
}

// ── 주소(URL) ──

/**
 * 주소 입력을 다듬는다.
 * - 앞에 https:// 가 없으면 붙인다 (예: "naver.me/abc" → "https://naver.me/abc")
 * - http:// 는 https:// 로 바꾼다
 * - 다른 방식(javascript:, data: 등)은 그대로 두어 아래 검사에서 거절된다
 */
export function normalizeUrlInput(value: string): string {
  const trimmed = cleanText(value);
  if (!trimmed) return "";
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^http:\/\//i.test(trimmed)) return `https://${trimmed.slice(7)}`;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed; // 다른 방식 → 거절
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  return `https://${trimmed}`;
}

/** https 주소인지 (아이디·비밀번호가 든 주소, 공백, 점 없는 호스트는 거절). */
export function isSafeHttpsUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  const host = url.hostname;
  if (!host.includes(".") || host.startsWith(".") || host.endsWith(".")) return false;
  return true;
}

/** 호스트가 목록의 도메인(또는 그 하위 도메인)인지. 예: hostMatches("m.booking.naver.com", ["naver.com"]) → true */
export function hostMatches(value: string, domains: readonly string[]): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return domains.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

/** https 주소 칸 (빈 값 허용). allowedHosts 를 주면 그 도메인만 받는다. */
export function httpsUrl(label: string, allowedHosts?: readonly string[]) {
  const max = SHOP_TEXT_LIMITS.url;
  return z
    .string({ error: `${withJosa(label, "을/를")} 확인해 주세요.` })
    .max(max * 2, { error: `${withJosa(label, "은/는")} ${max}자 이하로 적어 주세요.` })
    .transform(normalizeUrlInput)
    .pipe(
      z
        .string()
        .max(max, { error: `${withJosa(label, "은/는")} ${max}자 이하로 적어 주세요.` })
        .refine((v) => v === "" || isSafeHttpsUrl(v), {
          error: `${withJosa(label, "은/는")} https:// 로 시작하는 인터넷 주소로 적어 주세요.`,
        })
        .refine((v) => v === "" || !allowedHosts || hostMatches(v, allowedHosts), {
          error: `${label}에는 ${allowedHosts?.join(", ")} 주소만 넣을 수 있어요.`,
        }),
    );
}

// ── 전화번호 ──

/** 02-123-4567, 010-1234-5678, 0507-1234-5678, 1588-1234 */
export const PHONE_PATTERN = /^(?:0\d{1,3}-?\d{3,4}-?\d{4}|1\d{3}-?\d{4})$/;

/** 전화번호 모양 다듬기: 전각 숫자·여러 가지 대시·괄호·점·공백 정리 */
export function normalizePhoneInput(value: string): string {
  return cleanText(value)
    .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xff10 + 48))
    .replace(/[‐-―−﹣－]/g, "-")
    .replace(/^\(([0-9]+)\)\s*/, "$1-")
    .replace(/[\s.]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-|-$/g, "");
}

export function phone(label: string) {
  return z
    .string({ error: `${withJosa(label, "을/를")} 확인해 주세요.` })
    .max(60, { error: `${withJosa(label, "을/를")} 확인해 주세요.` })
    .transform(normalizePhoneInput)
    .pipe(
      z.string().refine((v) => v === "" || (v.length <= SHOP_TEXT_LIMITS.phone && PHONE_PATTERN.test(v)), {
        error: `${withJosa(label, "은/는")} 02-123-4567 처럼 숫자와 하이픈(-)으로 적어 주세요.`,
      }),
    );
}

// ── 날짜 ──

/** 달력에 있는 날짜인지 ("2026-02-30" 은 거절) */
export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** 날짜 칸: "" 이나 null 은 "정하지 않음"(null) */
export function optionalDate(label: string) {
  return z
    .union([z.literal(""), z.null(), z.string().max(10)], { error: `${withJosa(label, "을/를")} 확인해 주세요.` })
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || isRealDate(v), { error: `${withJosa(label, "을/를")} 달력에서 골라 주세요.` });
}

// ── 목록 항목 id ──

/**
 * 메뉴·이벤트·사진 id. 랜딩 글 칸 id(예: "menu.{id}.intro")에 들어가므로 점(.)이나 다른 기호는 받지 않는다.
 */
export const itemIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, { error: "항목 id 가 올바르지 않아요." });

// ── 가게 주소(slug) ──

/**
 * db/slugs.ts 의 RESERVED_SLUGS 에 더해 막는 주소 (모듈 B 제안).
 * 서비스 화면이나 공식 안내처럼 보여서 손님이 속을 수 있는 주소.
 */
export const EXTRA_RESERVED_SLUGS = [
  "shop",
  "shops",
  "manager",
  "managers",
  "support",
  "official",
  "notice",
  "static",
  "assets",
  "public",
  "robots",
  "sitemap",
  "favicon",
  "null",
  "undefined",
  "naver",
  "kakao",
  "instagram",
  "google",
] as const;

/** 이 말이 들어 있는 주소는 막는다 (로그인·관리 화면처럼 보이는 피싱 주소 방지) */
export const BLOCKED_SLUG_PARTS = ["admin", "login", "signin", "signup", "password", "verify"] as const;

export type SlugRuleCheck = { ok: true } | { ok: false; message: string };

/** 가게 주소 규칙 검사 (db/slugs.ts 규칙 + 위 추가 규칙). 중복 검사는 서버가 따로 한다. */
export function checkSlugRules(slug: string): SlugRuleCheck {
  const base = validateSlug(slug);
  if (!base.ok) return base;
  if ((EXTRA_RESERVED_SLUGS as readonly string[]).includes(slug) || BLOCKED_SLUG_PARTS.some((part) => slug.includes(part))) {
    return { ok: false, message: "이 주소는 쓸 수 없어요. 다른 주소를 골라 주세요." };
  }
  return { ok: true };
}

export const slugSchema = z
  .string({ error: "가게 주소를 적어 주세요." })
  .max(80, { error: "주소는 40자 이하로 해 주세요." })
  .transform((v) => cleanText(v).toLowerCase())
  .superRefine((value, ctx) => {
    const check = checkSlugRules(value);
    if (!check.ok) ctx.addIssue({ code: "custom", message: check.message });
  });
