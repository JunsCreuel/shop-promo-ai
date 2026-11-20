/**
 * 블로그 사진 (2026-11-20 P-035, 대표 "블로그 포스트용 일반 사진, 그 내용에 어울리는 기능"):
 * 사장님이 쓴 블로그 글을 붙여 넣으면 문단을 읽고 사진이 필요한 자리마다 글자 없는 사진을 붙인다.
 * 화면과 서버가 같은 문단 나누기를 쓴다 (서버가 고른 "몇 번 문단 뒤"가 화면의 같은 문단을 가리키게). 순수 계산만.
 */

/** 붙여 넣는 글 최대 길이 */
export const BLOG_TEXT_MAX = 5000;
/** 사진 자리 (Claude 가 이 범위에서 고른다) */
export const BLOG_SPOTS_MIN = 3;
export const BLOG_SPOTS_MAX = 6;
/** 문단이 너무 많은 글은 앞에서부터 이만큼만 (사진 자리 고르기에 충분) */
const MAX_PARAGRAPHS = 60;

/**
 * 빈 줄로 문단을 나눈다. 빈 줄이 하나도 없으면(줄마다 문단인 글) 줄바꿈으로 나눈다.
 * 앞뒤 빈칸을 지우고 빈 문단은 뺀다.
 */
export function splitParagraphs(text: string): string[] {
  const t = text.replace(/\r\n?/g, "\n").trim();
  if (!t) return [];
  const byBlank = t.split(/\n\s*\n/);
  const parts = byBlank.length > 1 ? byBlank : t.split("\n");
  return parts
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, MAX_PARAGRAPHS);
}

/** 사진 자리 하나: after = 이 번호(0부터) 문단 바로 뒤에 사진 */
export type BlogSpot = { after: number; scene: string; alt: string };

/** 서버가 받은 자리를 다듬는다: 문단 범위 안 · 같은 문단 한 번 · 문단 순서대로 · 최대 장수 */
export function cleanSpots(spots: BlogSpot[], paragraphs: number): BlogSpot[] {
  const seen = new Set<number>();
  return spots
    .filter((s) => Number.isInteger(s.after) && s.after >= 0 && s.after < paragraphs && s.scene.trim() && !seen.has(s.after) && seen.add(s.after))
    .sort((a, b) => a.after - b.after)
    .slice(0, BLOG_SPOTS_MAX);
}
