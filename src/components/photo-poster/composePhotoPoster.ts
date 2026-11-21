import { formatPrice } from "../auto-banner/copy";
import type { SetItem } from "../auto-banner/compose";
import { I, R, T, measure, rgba, type Ctx } from "../auto-banner/draw";
import { sizeById, type BannerSize } from "../banner-editor/templates";

/**
 * 사진 포스터 (2026-11-21 사용자 "1번부터" — 실제 음식 사진 누끼 + 메뉴 수에 맞춘 구도).
 * 그림 AI 를 쓰지 않는다: 사장님 사진을 배경만 지워 그대로 놓고, 글은 코드가 그려 항상 정확하다 (글자 검사가 필요 없음).
 * 구도는 메뉴 수로 정해진다 (LAYOUTS): 1 = 글 위 · 사진 아래 가운데 크게 / 2 = 대각선 / 3 = 지그재그.
 * 원리만 참고한 것 — 단색 바탕, 제목 하나, 가격은 늘 같은 뱃지, 사진과 글은 서로 맞은편 빈자리에.
 * 좌표는 기준 폭 625 단위 (draw.ts 와 같음). 결과는 편집기 레이어라 그대로 /banner 에서 고칠 수 있다.
 */

/** 바탕 한 색 + 글자색 + 포인트 색 하나(가격 뱃지). 포인트 색은 뱃지에만 쓴다 */
export const POSTER_TONES = [
  { id: "butter", name: "버터", bg: "#F1C24F", ink: "#3A2413", badge: "#3A2413", onBadge: "#FFFFFF" },
  { id: "cream", name: "크림", bg: "#F4EBDD", ink: "#2B2118", badge: "#C4501A", onBadge: "#FFFFFF" },
  { id: "peach", name: "살구", bg: "#F5C7A6", ink: "#47210F", badge: "#A93F18", onBadge: "#FFFFFF" },
  { id: "sage", name: "세이지", bg: "#CBD6B8", ink: "#22301F", badge: "#22301F", onBadge: "#FFFFFF" },
  { id: "ink", name: "먹색", bg: "#1F1B18", ink: "#F6EBDD", badge: "#F1C24F", onBadge: "#1F1B18" },
] as const;
export type PosterToneId = (typeof POSTER_TONES)[number]["id"];
type Tone = (typeof POSTER_TONES)[number];

/** photo = 배경을 지우고 빈 가장자리를 잘라 낸 사진 (w·h 는 비율을 알려고). 없으면 "사진 넣기" 자리 */
export type PosterPhoto = { src: string; w: number; h: number };
export type PosterMenu = { name: string; price: string; desc: string; photo: PosterPhoto | null };
export type PhotoPosterInput = { shop: string; headline: string; sub: string; tone: PosterToneId; menus: PosterMenu[] };

export const POSTER_MENU_MAX = 3;
export const POSTER_SIZE_ID = "a2";

const W = 625;
const M = 44;
const LH = 1.22;
type Box = { x: number; y: number; w: number; h: number };

/** 낱말 단위로 줄을 나눈다 (적은 줄바꿈은 그대로). 한 낱말이 폭보다 길면 글자 단위로 */
function wrap(text: string, size: number, maxW: number, weight: string): string[] {
  const out: string[] = [];
  const paras = text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const para of paras) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next, size, "gothic", weight) <= maxW) {
        line = next;
        continue;
      }
      if (line) out.push(line);
      line = "";
      for (const ch of word) {
        if (line && measure(line + ch, size, "gothic", weight) > maxW) {
          out.push(line);
          line = ch;
        } else line += ch;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/** maxLines 줄 안에 들어갈 때까지 글자 크기를 줄인다. 가장 작은 크기에서도 넘치면 줄을 더 쓴다 (글자는 빼지 않는다) */
function fitLines(text: string, size: number, min: number, maxW: number, maxLines: number, weight: string): { lines: string[]; size: number } {
  for (let s = size; s > min; s -= 2) {
    const lines = wrap(text, s, maxW, weight);
    if (lines.length <= maxLines) return { lines, size: s };
  }
  return { lines: wrap(text, min, maxW, weight), size: min };
}

type Line = { lines: string[]; size: number; weight: "500" | "700" | "800"; fill: string; gap: number; ls?: number };
const heightOf = (l: Line) => l.lines.length * l.size * LH;

/** 글 한 덩어리를 그리고 아래 끝 y 를 돌려준다 */
function put(c: Ctx, l: Line, x: number, y: number, w: number, align: "left" | "center"): number {
  if (!l.lines.length) return y;
  T(c, l.lines.join("\n"), x, y, l.size, l.fill, { w, align, fontWeight: l.weight, lineHeight: LH, letterSpacing: l.ls });
  return y + heightOf(l) + l.gap;
}

/** 가격 뱃지: 어느 구도에서나 같은 모양 (포인트 색 네모 + 굵은 숫자). 같은 묶음이라 편집기에서 함께 움직인다 */
const BADGE = { size: 25, padX: 15, h: 43 };
function badge(c: Ctx, tone: Tone, price: string, x: number, y: number, i: number) {
  const w = measure(price, BADGE.size, "gothic", "800") + BADGE.padX * 2;
  R(c, x, y, w, BADGE.h, tone.badge, { cornerRadius: 5, group: `price-${i}` });
  T(c, price, x, y + (BADGE.h - BADGE.size * LH) / 2, BADGE.size, tone.onBadge, { w, align: "center", fontWeight: "800", lineHeight: LH, group: `price-${i}` });
}

/** 사진을 상자 안에 비율 그대로 넣는다. ax·ay = 상자 안 자리 (0 왼쪽·위, 0.5 가운데, 1 오른쪽·아래) */
function photo(c: Ctx, tone: Tone, m: PosterMenu, i: number, box: Box, ax: number, ay: number) {
  const ratio = m.photo ? m.photo.w / m.photo.h : 4 / 3;
  const w = Math.min(box.w, box.h * ratio);
  const h = w / ratio;
  const shadow = m.photo ? { color: rgba(tone.id === "ink" ? "#000000" : tone.ink, 0.3), blur: 26 * c.k, y: 12 * c.k } : undefined;
  I(c, `photo-${i}`, m.photo?.src ?? null, box.x + (box.w - w) * ax, box.y + (box.h - h) * ay, w, h, { shadow });
}

/** 메뉴 이름 · 가격 뱃지 · 설명 한 덩어리 (2·3개 구도에서 사진 맞은편 빈자리에, 위아래 가운데) */
function caption(c: Ctx, tone: Tone, m: PosterMenu, i: number, box: Box, nameSize: number) {
  const price = formatPrice(m.price);
  const name: Line = { ...fitLines(m.name, nameSize, 18, box.w, 2, "800"), weight: "800", fill: tone.ink, gap: 12 };
  const desc: Line = { ...fitLines(m.desc, 17, 14, box.w, 3, "500"), weight: "500", fill: rgba(tone.ink, 0.78), gap: 0 };
  const parts = [name.lines.length ? heightOf(name) : 0, price ? BADGE.h : 0, desc.lines.length ? heightOf(desc) : 0].filter(Boolean);
  const total = parts.reduce((a, b) => a + b, 0) + 12 * Math.max(0, parts.length - 1);
  let y = box.y + Math.max(0, (box.h - total) / 2);
  y = put(c, name, box.x, y, box.w, "left");
  if (price) {
    badge(c, tone, price, box.x, y, i);
    y += BADGE.h + 12;
  }
  put(c, desc, box.x, y, box.w, "left");
}

/** 위쪽 글 (가게 이름 · 큰 제목 · 한 줄 설명). 아래 끝 y 를 돌려준다 */
function header(c: Ctx, tone: Tone, p: PhotoPosterInput, align: "left" | "center", headSize: number): number {
  const w = W - M * 2;
  let y = 50;
  y = put(c, { lines: p.shop.trim() ? [p.shop.trim()] : [], size: 15, weight: "700", fill: rgba(tone.ink, 0.72), gap: 14, ls: 1.5 }, M, y, w, align);
  y = put(c, { ...fitLines(p.headline, headSize, 30, w, 2, "800"), weight: "800", fill: tone.ink, gap: 16 }, M, y, w, align);
  const sub = fitLines(p.sub, 20, 15, w, 2, "500");
  if (!sub.lines.length) return y;
  if (align === "left") {
    R(c, M, y, w, 1.5, rgba(tone.ink, 0.35));
    y += 18;
  }
  return put(c, { ...sub, weight: "500", fill: rgba(tone.ink, 0.82), gap: 16 }, M, y, w, align);
}

type Layout = (c: Ctx, tone: Tone, p: PhotoPosterInput, H: number) => void;

/** 메뉴 1개: 글은 왼쪽 위, 사진은 아래 가운데에 크게 */
const single: Layout = (c, tone, p, H) => {
  const m = p.menus[0];
  let y = header(c, tone, p, "left", 62);
  y = put(c, { ...fitLines(m.name, 26, 18, W - M * 2, 1, "700"), weight: "700", fill: tone.ink, gap: 10 }, M, y, W - M * 2, "left");
  const price = formatPrice(m.price);
  if (price) {
    badge(c, tone, price, M, y, 0);
    y += BADGE.h;
  }
  const top = y + 22;
  photo(c, tone, m, 0, { x: W * 0.07, y: top, w: W * 0.86, h: H - 30 - top }, 0.5, 1);
};

/** 메뉴 2개 이상: 줄마다 사진과 글이 자리를 바꾼다 (2 = 대각선, 3 = 지그재그) */
const rows =
  (photoShare: number, headSize: number, nameSize: number): Layout =>
  (c, tone, p, H) => {
    const top = header(c, tone, p, "center", headSize) + 6;
    const rowH = (H - 34 - top) / p.menus.length;
    const pw = W * photoShare;
    const gap = 20;
    const side = 26;
    p.menus.forEach((m, i) => {
      const left = i % 2 === 0;
      const y = top + rowH * i;
      photo(c, tone, m, i, { x: left ? side : W - side - pw, y: y + 6, w: pw, h: rowH - 12 }, left ? 0 : 1, 0.5);
      const cw = W - side - pw - gap - M;
      caption(c, tone, m, i, { x: left ? side + pw + gap : M, y: y + 6, w: cw, h: rowH - 12 }, nameSize);
    });
  };

const LAYOUTS: Record<1 | 2 | 3, Layout> = { 1: single, 2: rows(0.56, 52, 30), 3: rows(0.5, 44, 26) };

const EMPTY: PosterMenu = { name: "", price: "", desc: "", photo: null };

export function composePhotoPoster(p: PhotoPosterInput, size: BannerSize = sizeById(POSTER_SIZE_ID)!): SetItem {
  const tone = POSTER_TONES.find((t) => t.id === p.tone) ?? POSTER_TONES[0];
  const menus = (p.menus.length ? p.menus : [EMPTY]).slice(0, POSTER_MENU_MAX);
  const c: Ctx = { k: size.width / W, L: [], n: 0 };
  // 바탕도 레이어로 둔다 (미리보기·다운로드·편집기가 레이어만 그린다)
  c.L.push({ id: "bg", kind: "rect", x: 0, y: 0, width: size.width, height: size.height, fill: tone.bg, locked: true, stretch: true });
  LAYOUTS[menus.length as 1 | 2 | 3](c, tone, { ...p, menus }, size.height / c.k);
  return { size, background: tone.bg, layers: c.L };
}
