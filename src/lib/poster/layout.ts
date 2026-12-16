import type { Box, TextFont } from "@/lib/reels/edit";
import { breakLines, lineText, toWords } from "@/lib/reels/text";
import { UNIT, partOf, type Look, type OutId, type PartId, type PhotoLook } from "./poster";

/** 글자 폭을 잰다 (화면에서는 캔버스, 시험에서는 어림) */
export type Measure = (text: string, size: number, font: TextFont) => number;
/** 문구 하나가 놓인 자리 (폭 1000 기준). dx · dy = 화면 밖으로 나가지 않게 다듬은 옮긴 거리 */
export type PartBox = Box & { id: PartId; lines: string[]; size: number; font: TextFont; dx: number; dy: number };
/** photo 가 null 이면 글자만. rule = 제목과 조건을 나누는 줄의 자리 */
export type Laid = { w: number; h: number; parts: PartBox[]; photo: Box | null; rule?: number };

const SIZE: Record<PartId, number> = { shop: 50, title: 82, until: 86, price: 50, contact: 50 };
/** 사진이 없으면 제목이 주인공 */
const SIZE_PLAIN: Record<PartId, number> = { shop: 54, title: 190, until: 92, price: 66, contact: 54 };
export const LEAD = 1.22;
const MAX_W = 880;
const MAX_LINES = 3;
/** 글자 띠가 이보다 커지면 글자를 같이 줄인다. 사진이 남는 자리 */
const BANDS = 0.56;
const MOST = 0.8;
/** 사진이 없을 때 글자가 차지할 수 있는 만큼 */
const FULL = 0.88;

type Block = { id: PartId; lines: string[]; size: number; font: TextFont; w: number; h: number };
const rowH = (r: readonly Block[]) => Math.max(...r.map((b) => b.h));

function block(id: PartId, text: string, size: number, font: TextFont, measure: Measure): Block {
  for (let s = size; ; s *= 0.95) {
    const width = (t: string) => measure(t, s, font);
    const lines = text.split("\n").flatMap((l) => breakLines(toWords(l.replace(/\*/g, "")), width, MAX_W).map(lineText));
    const w = Math.max(0, ...lines.map(width));
    if ((w <= MAX_W && lines.length <= MAX_LINES) || s < size * 0.4) return { id, lines, size: s, font, w, h: lines.length * s * LEAD };
  }
}

/** 위 띠(가게 · 제목) · 사진 · 아래 띠(기간, 가격과 연락처 한 줄). 문구가 길어지면 사진이 줄고 나머지 문구는 그대로 보인다 */
export function layPoster(look: Look, out: OutId, h: number, texts: Record<PartId, string>, measure: Measure): Laid {
  const o = look.outs[out];
  const plain = !o.photo.source;
  const sizes = plain ? SIZE_PLAIN : SIZE;
  const has = (id: PartId) => Boolean(texts[id].trim()) && !partOf(o, id).off;
  /** own = 담당자가 정한 크기까지. 빼면 기본 크기 */
  const build = (fit: number, own: boolean) => {
    const make = (ids: readonly PartId[]) => ids.filter(has).map((id) => block(id, texts[id], sizes[id] * (own ? partOf(o, id).k : 1) * fit, look.fonts[id] ?? "gothic", measure));
    const gap = 26 * fit * o.air;
    const pad = 62 * fit * o.air;
    const beside = 54 * fit;
    const last = make(["price", "contact"]);
    const oneRow = last.reduce((n, b) => n + b.w, 0) + beside * Math.max(0, last.length - 1) <= MAX_W;
    const above = make(["shop", "title"]).map((b) => [b]);
    const below = [...make(["until"]).map((b) => [b]), ...(oneRow ? [last] : last.map((b) => [b]))].filter((r) => r.length);
    const tall = (rows: readonly Block[][]) => (rows.length ? rows.reduce((n, r) => n + rowH(r), 0) + gap * (rows.length - 1) + pad * 2 : 0);
    return { above, below, a: tall(above), b: tall(below), gap, pad, beside };
  };
  // 긴 문구는 기본 크기에서 먼저 맞춘다. 한 문구를 키워도 나머지 크기는 그대로
  let fit = 1;
  while (fit > 0.4 && ((s) => s.a + s.b > h * (plain ? FULL : BANDS))(build(fit, false))) fit *= 0.95;
  let now = build(fit, true);
  while (fit > 0.3 && now.a + now.b > h * (plain ? 0.95 : MOST)) now = build((fit *= 0.95), true);

  const parts: PartBox[] = [];
  const put = (rows: readonly Block[][], top: number) => {
    let y = top;
    for (const r of rows) {
      const tallest = rowH(r);
      let x = (UNIT - r.reduce((n, one) => n + one.w, 0) - now.beside * (r.length - 1)) / 2;
      for (const one of r) {
        const p = partOf(o, one.id);
        const [hx, hy] = [x, y + (tallest - one.h) / 2];
        const px = Math.min(UNIT - one.w, Math.max(0, hx + p.dx * UNIT));
        const py = Math.min(h - one.h, Math.max(0, hy + p.dy * UNIT));
        parts.push({ id: one.id, lines: one.lines, size: one.size, font: one.font, x0: px, y0: py, x1: px + one.w, y1: py + one.h, dx: (px - hx) / UNIT, dy: (py - hy) / UNIT });
        x += one.w + now.beside;
      }
      y += tallest + now.gap;
    }
  };
  if (plain) {
    // 가게 이름은 맨 위, 제목은 남는 자리 가운데, 조건은 줄 아래
    const name = now.above.filter((r) => r[0].id === "shop");
    const title = now.above.filter((r) => r[0].id === "title");
    const from = now.pad + name.reduce((n, r) => n + rowH(r), 0);
    const to = h - now.b;
    put(name, now.pad);
    put(title, Math.max(from + now.gap, (from + to - title.reduce((n, r) => n + rowH(r), 0)) / 2));
    put(now.below, to + now.pad);
    return { w: UNIT, h, parts, photo: null, ...(now.below.length && title.length ? { rule: to } : {}) };
  }
  put(now.above, now.pad);
  put(now.below, h - now.b + now.pad);
  return { w: UNIT, h, parts, photo: { x0: 0, x1: UNIT, y0: now.a, y1: h - now.b } };
}

/** 사진을 칸에 꽉 채워 놓는다. 칸은 재단 여백까지 넓혀 잡아 잘라도 빈 곳이 없다 */
export function placePhoto(p: PhotoLook, area: Box, mw: number, mh: number) {
  const [aw, ah] = [area.x1 - area.x0, area.y1 - area.y0];
  const s = Math.max(aw / mw, ah / mh) * Math.max(1, p.zoom);
  const [w, h] = [mw * s, mh * s];
  const at = (from: number, size: number, full: number, c: number) => Math.min(from, Math.max(from + size - full, from + size / 2 - c * full));
  return { x: at(area.x0, aw, w, p.x), y: at(area.y0, ah, h, p.y), w, h };
}
/** 칸 안에서 사진을 끈 만큼 옮긴 자리 (끝에 닿으면 멈춘다) */
export function dragPhoto(p: PhotoLook, area: Box, mw: number, mh: number, dx: number, dy: number): PhotoLook {
  const now = placePhoto(p, area, mw, mh);
  const [cx, cy] = [(area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2];
  const clamp = (v: number, half: number) => Math.min(1 - half, Math.max(half, v));
  return { ...p, x: clamp((cx - now.x - dx) / now.w, (area.x1 - area.x0) / 2 / now.w), y: clamp((cy - now.y - dy) / now.h, (area.y1 - area.y0) / 2 / now.h) };
}
/** 재단 여백까지 넓힌 사진 칸 */
export const bledArea = (l: Laid, photo: Box, bleed: number): Box => ({ x0: -bleed, x1: l.w + bleed, y0: photo.y0 > 0 ? photo.y0 : -bleed, y1: photo.y1 < l.h ? photo.y1 : l.h + bleed });
