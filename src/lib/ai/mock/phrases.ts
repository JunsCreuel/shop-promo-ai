import type { BookingChannel } from "@/lib/types";
import { checkCopy, NEEDS_CHECK, type CheckShopContext, type CopyRules } from "@/lib/checks/copy";
import { normalizeForCompare, withEuro, withJosa } from "@/lib/checks/text";
import type { PromptShopData } from "../types";

/**
 * 가짜(mock) 결과용 문구 재료.
 * mock 결과도 서버 검사를 통과해야 하므로, 후보를 만든 뒤 같은 검사(checkCopy)로 걸러서 고른다.
 * 가게 데이터의 이름(상호·메뉴명·동네)만 넣고, 데이터 원문 문장은 그대로 옮기지 않는다.
 */

export { NEEDS_CHECK, withEuro, withJosa };

/** 검사를 통과하는 후보만 n 개 고른다. 모자라면 fallbacks 에서 채운다. */
export function pickPassing(
  options: string[],
  n: number,
  ctx: CheckShopContext,
  rules: (index: number) => CopyRules,
  fallbacks: string[] = SAFE_FALLBACKS,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const text of [...options, ...fallbacks]) {
    if (out.length >= n) break;
    const key = normalizeForCompare(text);
    if (!key || seen.has(key)) continue;
    const result = checkCopy(text, ctx, rules(out.length));
    if (result.rejected || result.needsCheck) continue;
    seen.add(key);
    out.push(result.text);
  }
  return out;
}

/** 어느 칸에도 넣을 수 있는 짧고 안전한 문구 (긴 것부터) */
export const SAFE_FALLBACKS = [
  "편안하게 쉬어 가는 관리 시간",
  "차분하게 쉬어 가는 시간",
  "편안하게 쉬어 가세요",
  "조용히 쉬어 가는 곳",
  "차분한 관리 시간",
  "편안한 관리 시간",
  "한결 편안한 시간",
  "쉬어 가는 시간",
  "편안한 쉼",
  "차분한 시간",
  "쉬어 가요",
];

/** 예약 경로별 버튼 글 (P1 hero.ctaLabel 안내 그대로) */
export const CTA_LABELS: Record<BookingChannel, string[]> = {
  naverBooking: ["네이버 예약하기", "예약하기", "지금 예약하기"],
  kakaoChannel: ["카톡 상담하기", "카톡 문의하기", "상담 문의하기"],
  phone: ["전화 예약하기", "예약 문의하기", "예약 상담하기"],
  instagramDm: ["DM 문의하기", "예약 문의하기", "상담 문의하기"],
  website: ["예약하기", "지금 예약하기", "예약 문의하기"],
  none: ["예약 문의하기", "상담 문의하기", "문의 남기기"],
};

/** 배너 행동 안내 줄 (P3 ctaLine 예시 그대로) */
export const CTA_LINES: Record<BookingChannel, string[]> = {
  naverBooking: ["네이버에서 예약하세요", "프로필 링크에서 예약하세요"],
  kakaoChannel: ["카톡으로 문의해 주세요", "카톡 상담 기다릴게요"],
  phone: ["전화로 예약해 주세요", "전화 예약 기다릴게요"],
  instagramDm: ["DM으로 문의해 주세요", "DM 문의 기다릴게요"],
  website: ["프로필 링크에서 예약하세요", "링크에서 예약하세요"],
  none: ["편하게 예약 문의 주세요", "예약 문의 기다릴게요"],
};

/** 게시물 예약 안내 한 문장 (P4 bookingGuide) */
export const BOOKING_GUIDES: Record<BookingChannel, string> = {
  naverBooking: "예약은 프로필 링크의 네이버 예약에서 하실 수 있어요.",
  kakaoChannel: "예약은 카톡 채널로 편하게 문의해 주세요.",
  phone: "예약은 전화로 편하게 문의해 주세요.",
  instagramDm: "예약은 DM으로 편하게 문의해 주세요.",
  website: "예약은 프로필 링크에서 하실 수 있어요.",
  none: "예약은 편하게 문의해 주세요.",
};

/** 대표(시그니처) 메뉴, 없으면 첫 메뉴 */
export function signatureMenu(data: PromptShopData) {
  return data.menus.find((m) => m.isSignature) ?? data.menus[0] ?? null;
}

/** 동네·역 이름 중 쓸 수 있는 것 */
export function placeName(data: PromptShopData): string {
  return data.region.neighborhood || data.region.station || data.region.searchNames[0] || "";
}

/** 업종 (비어 있으면 "관리실") */
export function categoryOf(data: PromptShopData): string {
  return data.category || "관리실";
}

/** 문자열을 seed 로 바꾼 작은 수 (같은 입력이면 같은 결과) */
export function seedOf(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** 목록을 seed 만큼 돌린다 (다시 만들 때 다른 후보가 앞에 오게) */
export function rotate<T>(list: T[], by: number): T[] {
  if (list.length === 0) return list;
  const k = ((by % list.length) + list.length) % list.length;
  return [...list.slice(k), ...list.slice(0, k)];
}
