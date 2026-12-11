/**
 * 그림 글자 대조 (순수 계산): 받은 그림에서 읽은 글(seen)이 넣은 글(expected)과 맞는지.
 * fullRender(포스터 · 웹배너 · 사진 먼저)와 menuBoard 가 같이 쓴다.
 */

const norm = (t: string) => t.normalize("NFC").replace(/\s+/g, "");
const numbersIn = (t: string) => (t.match(/\d[\d,]*/g) ?? []).map((n) => n.replace(/,/g, ""));

/**
 * 넣은 글이 모두 그대로 있고(띄어쓰기·줄 나눔은 안 봄),
 * 넣지 않은 숫자가 새로 생기지 않았는지 (AI 가 가격·할인율을 지어내 그리는 것 막기)
 */
export function feedTextsMatch(
  expected: string[],
  seen: string[],
): { ok: boolean; missing: string[]; extraNumbers: string[] } {
  const lines = seen.map(norm);
  const joined = lines.join("");
  const missing = expected.filter((e) => {
    const n = norm(e);
    return n && !lines.some((l) => l.includes(n)) && !joined.includes(n);
  });
  const allowed = new Set(expected.flatMap(numbersIn));
  const extraNumbers = [...new Set(seen.flatMap(numbersIn))].filter((n) => !allowed.has(n));
  return { ok: missing.length === 0 && extraNumbers.length === 0, missing, extraNumbers };
}
