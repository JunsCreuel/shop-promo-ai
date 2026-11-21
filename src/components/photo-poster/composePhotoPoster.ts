import { formatPrice } from "../auto-banner/copy";
import type { SetItem } from "../auto-banner/compose";
import { I, R, T, measure, rgba, type Ctx } from "../auto-banner/draw";
import { sizeById, type BannerSize, type Layer } from "../banner-editor/templates";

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
const LH = 1.22;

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

/**
 * 간격 (2026-11-22 사용자 "텍스트와 사진 간격이 너무 멀고, 간격이 일정하지 않고 가지각색"):
 * 칸을 먼저 나눠 두고 사진을 칸 안에 맞추면 사진 모양마다 빈자리가 달라진다 → 사진 크기를 먼저 정하고 글을 사진에 같은 간격으로 붙인다.
 * 모든 간격은 이 셋뿐이다. 내용 전체는 위아래 가운데에 놓는다 (남는 자리는 위아래 바깥 여백으로만).
 */
export const GAP = 24; // 사진 ↔ 글 (가로·세로 모두)
export const ROW_GAP = 32; // 메뉴 줄 ↔ 줄, 제목 ↔ 첫 줄
const EDGE = 48; // 위아래 바깥 여백의 최소
const SIDE = 40; // 좌우 바깥 여백의 최소
const SLACK = 2; // 글 칸 폭 여유 (캔버스가 줄을 바꾸지 않게)

/** 가격 뱃지: 어느 구도에서나 같은 모양 (포인트 색 네모 + 굵은 숫자) */
const BADGE = { size: 25, padX: 15, h: 43 };
const badgeWidth = (price: string) => measure(price, BADGE.size, "gothic", "800") + BADGE.padX * 2;
function badge(c: Ctx, tone: Tone, price: string, x: number, y: number, group: string) {
  const w = badgeWidth(price);
  R(c, x, y, w, BADGE.h, tone.badge, { cornerRadius: 5, group });
  T(c, price, x, y + (BADGE.h - BADGE.size * LH) / 2, BADGE.size, tone.onBadge, { w, align: "center", fontWeight: "800", lineHeight: LH, group });
}

/** 사진 크기: 넓이가 같게 (가로로 긴 사진·세로로 긴 사진이 비슷한 무게로 보이게), 최대 폭·높이 안에서 */
function photoSize(m: PosterMenu, area: number, maxW: number, maxH: number): { w: number; h: number } {
  const r = m.photo ? m.photo.w / m.photo.h : 4 / 3;
  const w = Number.isFinite(area) ? Math.sqrt(area * r) : Math.min(maxW, maxH * r);
  const s = Math.min(1, maxW / w, maxH / (w / r));
  return { w: w * s, h: (w / r) * s };
}
function drawPhoto(c: Ctx, tone: Tone, m: PosterMenu, i: number, x: number, y: number, w: number, h: number) {
  const shadow = m.photo ? { color: rgba(tone.id === "ink" ? "#000000" : tone.ink, 0.3), blur: 26 * c.k, y: 12 * c.k } : undefined;
  I(c, `photo-${i}`, m.photo?.src ?? null, x, y, w, h, { shadow });
}

/** 메뉴 이름 · 가격 뱃지 · 설명 한 덩어리. w = 실제 글이 차지하는 폭 (사진에 붙일 때 이 폭으로 잰다) */
type Caption = { name: Line; desc: Line; price: string; w: number; h: number };
const linesWidth = (l: Line) => Math.max(0, ...l.lines.map((t) => measure(t, l.size, "gothic", l.weight, false, l.ls ?? 0)));
function planCaption(m: PosterMenu, maxW: number, nameSize: number): Caption {
  const price = formatPrice(m.price);
  const name: Line = { ...fitLines(m.name, nameSize, 18, maxW, 2, "800"), weight: "800", fill: "", gap: 12 };
  const desc: Line = { ...fitLines(m.desc, 17, 14, maxW, 3, "500"), weight: "500", fill: "", gap: 0 };
  const parts = [name.lines.length ? heightOf(name) : 0, price ? BADGE.h : 0, desc.lines.length ? heightOf(desc) : 0].filter(Boolean);
  const h = parts.reduce((a, b) => a + b, 0) + 12 * Math.max(0, parts.length - 1);
  const w = Math.min(maxW, Math.max(linesWidth(name), price ? badgeWidth(price) : 0, linesWidth(desc)));
  return { name, desc, price, w, h };
}
function drawCaption(c: Ctx, tone: Tone, cap: Caption, i: number, x: number, y: number) {
  const group = `menu-${i}`;
  const w = cap.w + SLACK;
  if (cap.name.lines.length) {
    T(c, cap.name.lines.join("\n"), x, y, cap.name.size, tone.ink, { w, fontWeight: "800", lineHeight: LH, group });
    y += heightOf(cap.name) + 12;
  }
  if (cap.price) {
    badge(c, tone, cap.price, x, y, group);
    y += BADGE.h + 12;
  }
  if (cap.desc.lines.length) T(c, cap.desc.lines.join("\n"), x, y, cap.desc.size, rgba(tone.ink, 0.78), { w, fontWeight: "500", lineHeight: LH, group });
}

/** 위쪽 글 (가게 이름 · 큰 제목 · 한 줄 설명). 0 에서 시작해 아래 끝 y 를 돌려준다 */
function header(c: Ctx, tone: Tone, p: PhotoPosterInput, align: "left" | "center", headSize: number): number {
  const x = SIDE;
  const w = W - SIDE * 2;
  let y = put(c, { lines: p.shop.trim() ? [p.shop.trim()] : [], size: 15, weight: "700", fill: rgba(tone.ink, 0.72), gap: 14, ls: 1.5 }, x, 0, w, align);
  y = put(c, { ...fitLines(p.headline, headSize, 30, w, 2, "800"), weight: "800", fill: tone.ink, gap: 16 }, x, y, w, align);
  const sub = fitLines(p.sub, 20, 15, w, 2, "500");
  if (!sub.lines.length) return y - 16;
  if (align === "left") {
    R(c, x, y, w, 1.5, rgba(tone.ink, 0.35));
    y += 18;
  }
  return put(c, { ...sub, weight: "500", fill: rgba(tone.ink, 0.82), gap: 0 }, x, y, w, align);
}

/** 내용을 0 에서부터 그리고 전체 높이를 돌려준다 (위아래 가운데 맞춤은 composePhotoPoster 가) */
type Layout = (c: Ctx, tone: Tone, p: PhotoPosterInput, H: number) => number;

/** 메뉴 1개: 글은 왼쪽 위, 그 바로 아래(GAP) 사진을 가운데에 크게 */
const single: Layout = (c, tone, p, H) => {
  const m = p.menus[0];
  let y = header(c, tone, p, "left", 62) + GAP;
  const cap = planCaption(m, W - SIDE * 2, 26);
  drawCaption(c, tone, cap, 0, SIDE, y);
  y += cap.h;
  const s = photoSize(m, Infinity, W - SIDE * 2, H - EDGE * 2 - y - GAP);
  drawPhoto(c, tone, m, 0, (W - s.w) / 2, y + GAP, s.w, s.h);
  return y + GAP + s.h;
};

/**
 * 메뉴 2개 이상: 줄마다 [사진 · 글] 순서를 바꾼다 (2 = 대각선, 3 = 지그재그).
 * 한 줄 = 사진 + GAP + 글, 그 묶음을 가로 가운데에. 줄 사이는 ROW_GAP. 다 안 들어가면 사진을 같이 줄인다.
 */
const rows =
  (side: number, headSize: number, nameSize: number): Layout =>
  (c, tone, p, H) => {
    const top = header(c, tone, p, "center", headSize) + ROW_GAP;
    const inner = W - SIDE * 2;
    const capMin = 170;
    let plan: { s: { w: number; h: number }; cap: Caption; h: number }[] = [];
    for (let k = 1; k > 0.3; k *= 0.92) {
      plan = p.menus.map((m) => {
        const s = photoSize(m, (side * k) ** 2, inner - GAP - capMin, Infinity);
        const cap = planCaption(m, inner - GAP - s.w, nameSize);
        return { s, cap, h: Math.max(s.h, cap.h) };
      });
      const body = plan.reduce((a, r) => a + r.h, 0) + ROW_GAP * (plan.length - 1);
      if (top + body <= H - EDGE * 2) break;
    }
    let y = top;
    plan.forEach(({ s, cap, h }, i) => {
      const x0 = (W - (s.w + GAP + cap.w)) / 2;
      const photoFirst = i % 2 === 0;
      const px = photoFirst ? x0 : x0 + cap.w + GAP;
      const tx = photoFirst ? x0 + s.w + GAP : x0;
      drawPhoto(c, tone, p.menus[i], i, px, y + (h - s.h) / 2, s.w, s.h);
      drawCaption(c, tone, cap, i, tx, y + (h - cap.h) / 2);
      y += h + ROW_GAP;
    });
    return y - ROW_GAP;
  };

const LAYOUTS: Record<1 | 2 | 3, Layout> = { 1: single, 2: rows(300, 52, 30), 3: rows(235, 44, 26) };

const EMPTY: PosterMenu = { name: "", price: "", desc: "", photo: null };

export function composePhotoPoster(p: PhotoPosterInput, size: BannerSize = sizeById(POSTER_SIZE_ID)!): SetItem {
  const tone = POSTER_TONES.find((t) => t.id === p.tone) ?? POSTER_TONES[0];
  const menus = (p.menus.length ? p.menus : [EMPTY]).slice(0, POSTER_MENU_MAX);
  const c: Ctx = { k: size.width / W, L: [], n: 0 };
  const H = size.height / c.k;
  const total = LAYOUTS[menus.length as 1 | 2 | 3](c, tone, { ...p, menus }, H);
  // 내용 전체를 위아래 가운데로 (안쪽 간격은 그대로, 남는 자리는 바깥 여백으로만)
  const dy = Math.round(Math.max(EDGE, (H - total) / 2) * c.k);
  for (const l of c.L) l.y += dy;
  // 바탕도 레이어로 둔다 (미리보기·다운로드·편집기가 레이어만 그린다)
  const bg: Layer = { id: "bg", kind: "rect", x: 0, y: 0, width: size.width, height: size.height, fill: tone.bg, locked: true, stretch: true };
  return { size, background: tone.bg, layers: [bg, ...c.L] };
}
