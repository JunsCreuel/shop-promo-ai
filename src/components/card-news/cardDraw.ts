/** 카드뉴스 그리기에 같이 쓰는 도구 (composeInfoCard = 사진 카드, typeCard = 사진 없는 카드) */

export const FONT = '"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';

export type Ctx = CanvasRenderingContext2D;

export function cover(g: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

export function shade(g: Ctx, W: number, H: number, from: number, alpha: number) {
  const gr = g.createLinearGradient(0, H * from, 0, H);
  gr.addColorStop(0, "rgba(0,0,0,0)");
  gr.addColorStop(1, `rgba(0,0,0,${alpha})`);
  g.fillStyle = gr;
  g.fillRect(0, H * from, W, H * (1 - from));
}

export function font(g: Ctx, px: number, weight = 700) {
  g.font = `${weight} ${Math.round(px)}px ${FONT}`;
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

/** 정한 줄 수에 다 들어가는 가장 큰 글자 크기 (글이 잘리거나 카드 밖으로 나가지 않게) */
export function fitLines(g: Ctx, text: string, max: number, sizes: readonly number[], maxLines: number, weight = 700): { px: number; lines: string[] } {
  let last = { px: sizes[0], lines: [text] };
  for (const px of sizes) {
    font(g, px, weight);
    const lines = wrap(g, text, max, 99);
    last = { px, lines };
    if (lines.length <= maxLines && lines.every((l) => g.measureText(l).width <= max)) return last;
  }
  return { px: last.px, lines: last.lines.slice(0, maxLines) };
}

export function textLines(g: Ctx, lines: string[], x: number, y: number, lh: number, align: CanvasTextAlign = "left") {
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  lines.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}

export function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** 강조색 알약 + 폴더 아이콘 (시리즈 칩) */
export function chip(g: Ctx, text: string, x: number, y: number, s: number, accent: string, align: "left" | "center" = "left") {
  font(g, 30 * s, 600);
  const tw = g.measureText(text).width;
  const icon = 34 * s;
  const w = tw + icon + 64 * s;
  const h = 64 * s;
  const left = align === "center" ? x - w / 2 : x;
  g.fillStyle = accent;
  roundRect(g, left, y, w, h, h / 2);
  g.fill();
  // 폴더 아이콘
  g.fillStyle = "#fff";
  const fx = left + 26 * s;
  const fy = y + h / 2 - 11 * s;
  g.beginPath();
  g.moveTo(fx, fy);
  g.lineTo(fx + 12 * s, fy);
  g.lineTo(fx + 16 * s, fy + 4 * s);
  g.lineTo(fx + 32 * s, fy + 4 * s);
  g.lineTo(fx + 32 * s, fy + 24 * s);
  g.lineTo(fx, fy + 24 * s);
  g.closePath();
  g.fill();
  g.fillStyle = "#fff";
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText(text, fx + icon + 10 * s, y + h / 2 + 1);
  g.textBaseline = "alphabetic";
  return y + h;
}

export function divider(g: Ctx, x: number, y: number, w: number, s: number) {
  g.fillStyle = "rgba(255,255,255,0.55)";
  g.fillRect(x, y, w, Math.max(1, 2 * s));
}

/** 점 + 강조색 이름표 + 흰 값 */
export function rowLine(g: Ctx, line: string, x: number, y: number, s: number, accent: string, px = 32, max = 900) {
  const [label, ...rest] = line.trim().split(/\s+/);
  g.fillStyle = accent;
  g.beginPath();
  g.arc(x + 7 * s, y - px * s * 0.33, 7 * s, 0, Math.PI * 2);
  g.fill();
  font(g, px * s, 600);
  g.textAlign = "left";
  g.fillText(label, x + 26 * s, y);
  const lw = g.measureText(label).width;
  const at = x + 26 * s + lw + 18 * s;
  const value = rest.join(" ");
  const f = fitLines(g, value, max - (at - x), [px * s, px * s * 0.9, px * s * 0.8, px * s * 0.7], 1, 500);
  font(g, f.px, 500);
  g.fillStyle = "#fff";
  g.fillText(value, at, y);
}

export function pin(g: Ctx, x: number, y: number, s: number, accent: string) {
  g.fillStyle = accent;
  g.beginPath();
  g.arc(x, y, 14 * s, Math.PI, 0);
  g.lineTo(x, y + 26 * s);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(0,0,0,0.35)";
  g.beginPath();
  g.arc(x, y, 5 * s, 0, Math.PI * 2);
  g.fill();
}

export function insetPhoto(g: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, s: number, r = 0) {
  g.save();
  g.shadowColor = "rgba(0,0,0,0.35)";
  g.shadowBlur = 24 * s;
  g.fillStyle = "#fff";
  roundRect(g, x - 6 * s, y - 6 * s, w + 12 * s, h + 12 * s, r ? r + 6 * s : 0);
  g.fill();
  g.restore();
  g.save();
  roundRect(g, x, y, w, h, r);
  g.clip();
  cover(g, img, x, y, w, h);
  g.restore();
}

export function whitePill(g: Ctx, text: string, x: number, y: number, s: number, px = 32, color = "#222") {
  font(g, px * s, 600);
  const w = g.measureText(text).width + 56 * s;
  const h = px * s + 34 * s;
  g.fillStyle = "#fff";
  roundRect(g, x, y, w, h, h / 2);
  g.fill();
  g.fillStyle = color;
  g.textBaseline = "middle";
  g.textAlign = "left";
  g.fillText(text, x + 28 * s, y + h / 2 + 1);
  g.textBaseline = "alphabetic";
  return w;
}

export function isTag(t: string) {
  return t.trim().startsWith("#");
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

/** 글 한 덩어리: 정한 줄 수에 맞는 크기로 (sizes 큰 것부터) */
export function para(g: Ctx, text: string, o: { x: number; max: number; sizes: readonly number[]; lines?: number; weight?: number; color: string; lh?: number; align?: CanvasTextAlign }): Block {
  const weight = o.weight ?? 500;
  const f = fitLines(g, text, o.max, o.sizes, o.lines ?? 2, weight);
  const lh = f.px * (o.lh ?? 1.45);
  return {
    h: f.lines.length * lh,
    draw: (y) => {
      font(g, f.px, weight);
      g.fillStyle = o.color;
      textLines(g, f.lines, o.x, y + (lh - f.px) / 2 + f.px * 0.86, lh, o.align ?? "left");
    },
  };
}
