/** 그림 속 글을 고친 뒤 주문 칸 값을 맞추는 계산 (결과 화면 문구 수정, FullResults) */

/**
 * 주문 칸 값(가격 · 정가 · 가게 이름)을 바꾼 글에 맞춰 (글자 검사가 예전 값을 찾지 않게).
 * 조각 글의 같은 줄끼리 짝지어: 그 줄이 값과 같으면 바뀐 줄, 값이 줄 안에 있으면 앞뒤 글을 떼고 남은 부분. 못 찾으면 그대로
 */
export function swapField(value: string, changes: { old: string; now: string }[]): string {
  const v = value.trim();
  if (!v) return value;
  for (const c of changes) {
    const oldLines = c.old
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const nowLines = c.now
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    for (let k = 0; k < oldLines.length; k++) {
      const o = oldLines[k];
      const n = nowLines[k];
      if (n === undefined || o === n) continue;
      if (o === v) return n;
      const at = o.indexOf(v);
      if (at < 0) continue;
      const head = o.slice(0, at);
      const tail = o.slice(at + v.length);
      if (n.startsWith(head) && n.endsWith(tail) && n.length > head.length + tail.length)
        return n.slice(head.length, n.length - tail.length).trim();
    }
  }
  return value;
}
