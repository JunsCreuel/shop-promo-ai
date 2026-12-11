/**
 * 정가 → 판매가 판단 한 곳 (P-029 B · P-029 A 후속 3, 2026-12-01 운영 "순대국밥 9,000원에서 8,000원으로 내렸어요 포스터").
 * 문답(할인 상황을 골라도 되나 · 알아들은 사실)과 포스터 글 정리(draftFrom 의 정가 칸)가 같이 쓴다 — 서버 · 화면 둘 다 쓰는 순수 값만.
 */

/** "9,000원 → 8,000원" · "9,000원에서 8,000원(으로)" */
export const PRICE_CUT =
  /(\d{1,3}(?:,\d{3})+|\d+)\s*원\s*(?:→|->|⇒|에서)\s*(\d{1,3}(?:,\d{3})+|\d+)\s*원/;
export const amount = (t: string) => Number(t.replace(/[^\d]/g, ""));

/**
 * "기존가 13만원, 연말 할인 이벤트로 50% 할인해 65,000원" — 정가 말 뒤 금액 → 뒤따르는 금액 (사이에 할인율은 있어도 됨)
 * (2026-12-07 대표 에스테틱 시험: 기존가가 포스터에서 빠짐)
 */
const LIST_CUT =
  /(?:기존\s*가격?|정가|원래\s*가격?|원가|평소\s*가격?)\s*(\d[\d,]*)\s*(만)?\s*원((?:[^\d]|\d{1,2}\s*%){0,40}?)(\d[\d,]*)\s*(만)?\s*원/;
const won = (n: string, man?: string) => amount(n) * (man ? 10_000 : 1);

/** 정가 > 판매가인 첫 금액 쌍 (오른 가격은 다른 뜻이라 null) */
export function priceCut(lines: readonly string[]): { was: string; now: string } | null {
  for (const l of lines) {
    const m = PRICE_CUT.exec(l);
    if (m && amount(m[1]) > amount(m[2])) return { was: m[1], now: m[2] };
  }
  for (const l of lines) {
    const m = LIST_CUT.exec(l);
    if (!m) continue;
    const was = won(m[1], m[2]);
    const now = won(m[4], m[5]);
    if (was > now && now > 0)
      return { was: was.toLocaleString("en-US"), now: now.toLocaleString("en-US") };
  }
  return null;
}

/** 가격을 내렸다고 말했나 (금액 쌍 · "내렸어요" · "인하" · "낮췄어요") — 할인을 말한 것으로 본다 */
export function cutSaid(text: string): boolean {
  return priceCut([text]) !== null || /내렸|내려요|인하|낮췄|낮춰요|가격\s*다운/.test(text);
}

/** 정가 → 판매가를 혜택 칸에 쓰는 꼴 ("9,000원 → 8,000원") — 포스터 글 정리가 이 줄을 정가 · 판매가로 나눈다 */
export function cutLine(c: { was: string; now: string }): string {
  return `${c.was}원 → ${c.now}원`;
}
