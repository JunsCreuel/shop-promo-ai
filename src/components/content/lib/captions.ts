import type { InstagramTopic } from "@/lib/ai/types";
import { assembleInstagramCaption, assemblePlaceNewsBody } from "@/lib/ai/service/blocks";
import type { NoticeInput } from "@/lib/types";
import type { ContentShop } from "./types";

/**
 * 인스타그램 캡션·플레이스 소식 본문 조립 (순수 함수 — 서버와 화면이 같이 쓴다).
 *
 * engine-prompts.md "서버가 붙이는 데이터 블록":
 *   인스타그램 = hook → body → (이벤트 안내 또는 공지 일정) → bookingGuide → 가게 정보 → 해시태그
 *   플레이스 소식 = body → (이벤트 안내 또는 공지 일정)
 * 숫자(혜택·기간·전화)는 AI 가 쓰지 않고 여기서 가게 데이터 그대로 붙인다.
 * 초안을 만든 뒤 혜택을 바꿔도, 복사할 때 다시 조립하므로 언제나 최신 값이 나간다.
 *
 * 붙여 넣기 규칙: 마크다운·HTML 없이 글자만, 문단 사이는 빈 줄 하나, 줄 끝 공백 없음.
 */

/** 인스타그램 캡션 최대 글자 수 */
export const INSTAGRAM_CAPTION_MAX = 2200;

/** 실제 있는 날짜인지 ("2026-02-30" 같은 날은 false) */
export function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return utc.getUTCFullYear() === y && utc.getUTCMonth() === m - 1 && utc.getUTCDate() === d;
}

/** 글자 수 (이모지·결합 문자도 한 글자로) */
export function charCount(text: string): number {
  return [...new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(text)].length;
}

// 줄바꿈을 뺀 제어 문자, 보이지 않는 글자, 글자 방향을 바꾸는 글자
const UNSAFE_CHARS = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B-\u200F\u2060\uFEFF\u202A-\u202E\u2066-\u2069]/g;

/** 한 줄로 정리 (줄바꿈·연속 공백 없애기) */
export function oneLine(text: string): string {
  return text
    .replace(/\r\n?|\n|\u2028|\u2029/g, " ")
    .replace(UNSAFE_CHARS, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * 붙여 넣기 좋게 정리: 줄바꿈 통일, 보이지 않는 글자 제거, 줄 끝 공백 제거, 빈 줄은 한 줄까지.
 * 인스타그램·네이버 플레이스 모두 글자만 받으므로 마크다운 기호는 넣지 않는다.
 */
export function normalizeForPaste(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u2028\u2029]/g, "\n")
    .replace(/\t/g, " ")
    .replace(UNSAFE_CHARS, "")
    .split("\n")
    .map((line) => line.replace(/ {2,}/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 해시태그 한 개 정리: '#'·공백·문장부호를 빼고 글자·숫자·밑줄만 남긴다 */
export function cleanHashtag(raw: string): string {
  return raw.normalize("NFC").replace(/[^\p{L}\p{N}_]/gu, "");
}

/** 해시태그 목록 정리: 하나씩 정리하고 빈 것·중복(대소문자 무시)을 뺀다 */
export function cleanHashtagList(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const tag = cleanHashtag(raw);
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}

/** 해시태그 목록 → "#태그1 #태그2" (빈 것·중복 제외) */
export function formatHashtags(tags: string[]): string {
  return cleanHashtagList(tags)
    .map((t) => `#${t}`)
    .join(" ");
}

/** "#태그1 #태그2, 태그3" 처럼 쓴 글 → ["태그1", "태그2", "태그3"] */
export function parseHashtagInput(text: string): string[] {
  return cleanHashtagList(text.split(/[\s,#]+/));
}

export interface InstagramParts {
  hook: string;
  body: string;
  bookingGuide: string;
  hashtags: string[];
}

/** 블록을 붙일 때 쓰는 가게 값 (모듈 A 의 조립 함수가 받는 모양) */
export type BlockShop = Pick<ContentShop, "name" | "region" | "booking" | "phone" | "events">;

function findEvent(shop: Pick<ContentShop, "events">, eventId: string | undefined) {
  return eventId ? (shop.events.find((e) => e.id === eventId) ?? null) : null;
}

/**
 * 인스타그램 캡션: 가게 데이터로 블록까지 붙여 한 번에.
 * 블록 모양은 모듈 A(src/lib/ai/service/blocks.ts)와 같은 함수를 써서, AI 응답의 캡션과 저장·복사하는 캡션이 같다.
 */
export function buildInstagramCaption(
  shop: BlockShop,
  draft: InstagramParts & { topic: InstagramTopic; eventId?: string; notice?: NoticeInput | null },
): string {
  const parts = {
    hook: oneLine(draft.hook),
    body: normalizeForPaste(draft.body),
    bookingGuide: oneLine(draft.bookingGuide),
    hashtags: cleanHashtagList(draft.hashtags),
  };
  const event = draft.topic === "eventPromo" ? findEvent(shop, draft.eventId) : null;
  const notice = draft.topic === "notice" ? (draft.notice ?? null) : null;
  return normalizeForPaste(assembleInstagramCaption(shop, parts, draft.topic, { event, notice }));
}

/** 플레이스 소식 본문: AI 본문 + 이벤트 안내/공지 일정 */
export function buildPlaceNewsBody(
  shop: Pick<ContentShop, "events">,
  draft: { body: string; newsTopic: "event" | "notice"; eventId?: string; notice?: NoticeInput | null },
): string {
  const event = draft.newsTopic === "event" ? findEvent(shop, draft.eventId) : null;
  const notice = draft.newsTopic === "notice" ? (draft.notice ?? null) : null;
  return normalizeForPaste(assemblePlaceNewsBody(normalizeForPaste(draft.body), { event, notice }));
}
