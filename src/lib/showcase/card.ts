import { splitFeed } from "@/lib/event/verify";

/**
 * 첫 화면 예시 띠의 세트 카드 글 (2026-11-17 사용자 결정: 캠펭처럼 예시가 흐르는 띠, 카드 = 피드 이미지 + 피드 첫 줄 + 네이버 상품명).
 * 세트 기획 결과(plan)에서 꺼내기만 한다. 글은 AI 가 쓴 것을 검사까지 통과한 그대로 쓰고 새로 만들지 않는다.
 */

export type ShowcaseText = { caption: string; productName: string; headline: string };

/** 카드에 보일 피드 첫 줄 최대 글자 수 (카드 두 줄) */
export const CAPTION_MAX = 60;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** 피드 본문 대화 부분의 첫 문장 (본문 A → B → 예전 caption 순서) */
export function firstLine(body: string): string {
  const talk = splitFeed(body)?.talk ?? body;
  const para = talk.split(/\n\s*\n/).map((x) => x.trim()).find(Boolean) ?? "";
  const sentence = (para.split(/(?<=[.?!…])\s+|\n+/)[0] ?? "").trim();
  const chars = Array.from(sentence);
  return chars.length > CAPTION_MAX ? `${chars.slice(0, CAPTION_MAX - 1).join("").trimEnd()}…` : sentence;
}

export function showcaseText(plan: Record<string, Record<string, unknown>> | null | undefined): ShowcaseText | null {
  const feed = plan?.ig_feed;
  if (!feed) return null;
  const body = str(feed.captionA) || str(feed.captionB) || str(feed.caption);
  const caption = body ? firstLine(body) : "";
  const headline = str(feed.imageHeadline);
  if (!caption || !headline) return null;
  return { caption, productName: str(plan?.naver_booking?.productName), headline };
}
