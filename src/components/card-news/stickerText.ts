/**
 * 카드뉴스 혜택 스티커 글 (P-006 2차 2026-11-25 서비스기획팀: 마지막 장 별 스티커에 혜택 전체를 넣어 안 읽힐 만큼 작았다).
 * 8자 안이면 그대로, 길면 핵심만: 할인율("10% 할인") · 1+1 · 마지막 가격(판매가, "8,000원" / 뒤에 할인이면 "1,000원 할인") · "…무료" · 그 밖엔 끝쪽 낱말.
 * 전체 혜택은 혜택 장(내용 카드)에 그대로 있다. 세 테마(메모장·파스텔·포토 엽서)가 같이 쓴다.
 */
const MAX = 8;

/** 끝에서부터 낱말 단위로 max 자 안에 (한 낱말이 넘치면 그 낱말 끝 max 자) */
function clipEnd(t: string, max: number): string {
  const words = t.split(" ");
  let out = "";
  for (let i = words.length - 1; i >= 0; i--) {
    const next = out ? `${words[i]} ${out}` : words[i];
    if (next.length > max) break;
    out = next;
  }
  return out || t.slice(-max);
}

export function stickerText(benefit: string): string {
  const b = benefit.replace(/\s+/g, " ").trim();
  if (b.length <= MAX) return b;
  const pct = /(\d{1,3})\s*%/.exec(b);
  if (pct) return /할인/.test(b) ? `${pct[1]}% 할인` : `${pct[1]}%`;
  const plus = /\d\s*\+\s*\d/.exec(b);
  if (plus) return plus[0].replace(/\s+/g, "");
  const prices = [...b.matchAll(/\d[\d,]*\s*원/g)];
  if (prices.length) {
    const last = prices[prices.length - 1];
    const t = last[0].replace(/\s+/g, "");
    return /^\s*할인/.test(b.slice((last.index ?? 0) + last[0].length)) ? `${t} 할인` : t;
  }
  const free = b.indexOf("무료");
  if (free >= 0) return clipEnd(b.slice(0, free + 2), MAX);
  return clipEnd(b, MAX);
}
