import type {
  Fill,
  FontKey,
  ImageLayer,
  Layer,
  ShapeLayer,
  TextLayer,
} from "../banner-editor/templates";
import { fontFamilyOf } from "../banner-editor/fonts";

/**
 * 배너 그리기 도우미. 좌표는 기준 배너(가로 625) 단위로 받고, 실제 크기 배율 k 를 곱해 레이어로 만든다.
 * 글 폭은 브라우저의 실제 글꼴로 잰다 (여러 색이 섞인 줄·가운데 맞춤을 정확히 하려고).
 */

// ───────────────────────── 글 폭 재기 ─────────────────────────

let ctx: CanvasRenderingContext2D | null = null;
/** 실제 글꼴로 글 폭 재기 (브라우저 밖이면 어림값) */
export function measure(
  text: string,
  size: number,
  font: FontKey = "gothic",
  weight = "500",
  italic = false,
  ls = 0,
): number {
  if (typeof document !== "undefined") {
    if (!ctx) ctx = document.createElement("canvas").getContext("2d");
    if (ctx) {
      ctx.font = `${italic ? "italic " : ""}${weight} ${size}px ${fontFamilyOf(font, "sans-serif")}`;
      return ctx.measureText(text).width + ls * [...text].length;
    }
  }
  let w = 0;
  for (const ch of text) w += (/[가-힣]/.test(ch) ? 0.95 : ch === " " ? 0.28 : 0.58) * size + ls;
  return w;
}

// ───────────────────────── 도우미 (좌표는 기준 배너 625 단위) ─────────────────────────

export type Ctx = { k: number; L: Layer[]; n: number };
export type TOpt = Partial<
  Omit<TextLayer, "id" | "kind" | "text" | "x" | "y" | "width" | "fontSize" | "fill">
> & { w?: number };

export function T(
  c: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  o: TOpt = {},
) {
  const { w, ...rest } = o;
  const width =
    w ??
    Math.max(
      10,
      measure(
        text,
        size,
        rest.font ?? "gothic",
        rest.fontWeight ?? "500",
        rest.italic,
        rest.letterSpacing ?? 0,
      ) +
        size * 0.6,
    );
  c.L.push({
    id: `t${c.n++}`,
    kind: "text",
    text,
    x: Math.round(x * c.k),
    y: Math.round(y * c.k),
    width: Math.round(width * c.k),
    fontSize: Math.round(size * c.k),
    fontWeight: "500",
    font: "gothic",
    fill,
    align: "left",
    lineHeight: 1.25,
    ...rest,
    letterSpacing: rest.letterSpacing ? rest.letterSpacing * c.k : undefined,
    strokeWidth: rest.strokeWidth ? rest.strokeWidth * c.k : undefined,
  });
}
export function R(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: Fill,
  o: Partial<ShapeLayer> = {},
) {
  const k = c.k;
  const rr = o.cornerRadius;
  c.L.push({
    id: `r${c.n++}`,
    kind: "rect",
    x: Math.round(x * k),
    y: Math.round(y * k),
    width: Math.round(w * k),
    height: Math.round(h * k),
    fill,
    ...o,
    cornerRadius: Array.isArray(rr) ? rr.map((v) => v * k) : rr !== undefined ? rr * k : undefined,
    strokeWidth: o.strokeWidth ? o.strokeWidth * k : undefined,
    dash: o.dash?.map((v) => v * k),
  });
}
export function E(
  c: Ctx,
  cx: number,
  cy: number,
  r: number,
  fill: Fill,
  o: Partial<ShapeLayer> = {},
) {
  c.L.push({
    id: `e${c.n++}`,
    kind: "ellipse",
    x: Math.round((cx - r) * c.k),
    y: Math.round((cy - r) * c.k),
    width: Math.round(2 * r * c.k),
    height: Math.round(2 * r * c.k),
    fill,
    ...o,
    strokeWidth: o.strokeWidth ? o.strokeWidth * c.k : undefined,
  });
}
export function I(
  c: Ctx,
  id: string,
  src: string | null,
  x: number,
  y: number,
  w: number,
  h: number,
  o: Partial<ImageLayer> = {},
) {
  const k = c.k;
  const rr = o.cornerRadius;
  c.L.push({
    id,
    kind: "image",
    src,
    x: Math.round(x * k),
    y: Math.round(y * k),
    width: Math.round(w * k),
    height: Math.round(h * k),
    ...o,
    cornerRadius: Array.isArray(rr) ? rr.map((v) => v * k) : rr !== undefined ? rr * k : undefined,
  });
}
/** 여러 색이 섞인 한 줄: [글, 색, 크기?] 들을 cx 가운데(또는 x 왼쪽)부터 이어 붙인다 */
export function spans(
  c: Ctx,
  parts: {
    text: string;
    fill: string;
    size: number;
    weight?: TextLayer["fontWeight"];
    deco?: TextLayer["decoration"];
  }[],
  x: number,
  baseY: number,
  align: "left" | "center",
  font: FontKey = "gothic",
) {
  const ws = parts.map((p) => measure(p.text, p.size, font, p.weight ?? "500"));
  let cur = align === "center" ? x - ws.reduce((a, b) => a + b, 0) / 2 : x;
  const maxSize = Math.max(...parts.map((p) => p.size));
  parts.forEach((p, i) => {
    // 캔버스가 앞뒤 공백을 지우므로, 공백 폭만큼 자리를 옮기고 글은 공백 없이 그린다
    const lead = p.text.length - p.text.trimStart().length;
    const body = p.text.trim();
    const shift = lead ? measure(p.text.slice(0, lead), p.size, font, p.weight ?? "500") : 0;
    // 글자 아래선을 맞춘다 (큰 글자 기준)
    if (body)
      T(c, body, cur + shift, baseY + (maxSize - p.size) * 0.82, p.size, p.fill, {
        font,
        fontWeight: p.weight ?? "500",
        decoration: p.deco,
        w: measure(body, p.size, font, p.weight ?? "500") + p.size * 0.6,
      });
    cur += ws[i];
  });
}
/** 한 줄이 maxW 안에 들어가도록 글자 크기를 줄인다 */
export function fit(
  text: string,
  size: number,
  maxW: number,
  font: FontKey = "gothic",
  weight = "500",
  ls = 0,
): number {
  const w = measure(text, size, font, weight, false, ls);
  return w > maxW ? Math.floor((size * maxW) / w) : size;
}
export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
