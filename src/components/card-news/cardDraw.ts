/** 카드뉴스 그리기에 같이 쓰는 도구 (composePage · cardFrame) */

export type Ctx = CanvasRenderingContext2D;

/** 사진을 칸에 채울 때: zoom = 1 이면 꽉 차는 가장 작은 크기, x · y = 남는 폭에서 보이는 자리 (0 ~ 1, 0.5 = 가운데) */
export type Fit = { zoom: number; x: number; y: number };
export const FIT: Fit = { zoom: 1, x: 0.5, y: 0.5 };

export function cover(g: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, fit: Fit = FIT) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * Math.max(1, fit.zoom);
  const sw = w / s;
  const sh = h / s;
  g.drawImage(img, (img.naturalWidth - sw) * fit.x, (img.naturalHeight - sh) * fit.y, sw, sh, x, y, w, h);
}

/** 글자 폭에 맞춰 줄을 나눈다 (낱말 단위). 두 줄 이상이면 줄 길이를 고르게 — "…꼭 들를 / 3곳"처럼 한 낱말만 남지 않게 */
export function wrap(g: Ctx, text: string, max: number, maxLines = 2): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const fill = (limit: number) => {
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (g.measureText(next).width <= limit || !cur) cur = next;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  };
  const full = fill(max);
  if (full.length < 2) return full;
  let best = full;
  for (let limit = max - 20; limit > max * 0.4; limit -= 20) {
    const next = fill(limit);
    if (next.length > full.length) break;
    best = next;
  }
  return best.slice(0, maxLines);
}

export function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** 세로로 쌓는 조각 하나 (높이를 먼저 재고 그린다 — 줄이 늘어도 겹치거나 아래로 넘치지 않게) */
export type Block = { h: number; draw: (y: number) => void };
export const gap = (h: number): Block => ({ h, draw: () => {} });
export const heightOf = (blocks: readonly Block[]) => blocks.reduce((n, b) => n + b.h, 0);
export function stack(blocks: readonly Block[], y: number): number {
  for (const b of blocks) {
    b.draw(y);
    y += b.h;
  }
  return y;
}
