import type { SetItem } from "../auto-banner/compose";
import { E, R, T, measure, type Ctx } from "../auto-banner/draw";
import type { Layer } from "../banner-editor/templates";
import type { CodeItem, CodeLookCompose, CodeLookInput, CodePalette } from "./types";

/**
 * 가격 티어 카드 (밤샘 리서치 "가격 티어 카드" — 실제 피부관리샵 할인 포스터에서 뽑은 짜임, 사진 없이 코드로).
 * 위 = 작은 머리글 + 큰 제목(왼쪽 맞춤) → 가운데 = 사장님이 적은 줄 → 카드 한 줄(메뉴 1~3개) → 아래 띠 = 가게 이름·기간·전화.
 * 카드는 모두 같은 모양, 추천 한 장(3장이면 가운데, 2장이면 둘째)만 강조색 테두리. 띠 글은 넣지 않는다 (적은 글만).
 * 좌표는 짧은 변 1080 단위 (카드 모서리 24 · 이름 28 · 정가 24 · 판매가 52 는 1080 기준 값).
 *   세로 3:4 · 4:5 = 위에서 아래로 / 9:16 = 카드를 위아래로 쌓은 줄 / 정사각 = 세로와 같고 글이 조금 작음 / 가로 16:9 = 왼쪽 글 · 오른쪽 카드.
 * 자리가 모자라면 글·간격을 함께 조금씩 줄여 다시 짠다 (SCALES).
 */

const BASE = 1080;
/** 카드는 많아도 3장 (4장 넘게는 안 그림) */
export const TIER_MAX_CARDS = 3;
const MAX_LINES = 3;
const SLACK = 2; // 글 칸 폭 여유 (캔버스가 줄을 바꾸지 않게)
const RADIUS = 24;
const BORDER = 3;
const SCALES = [1, 0.92, 0.85, 0.78, 0.72, 0.66, 0.6];

type Weight = "500" | "700" | "800";
type Align = "left" | "center" | "right";
type Tone = Exclude<keyof CodePalette, "onAccent">;
/** 그릴 글 한 덩어리 (줄 나눔·크기를 미리 정해 둔 것) */
type Txt = { lines: string[]; size: number; weight: Weight; lh: number };
/** 높이를 먼저 알고, 자리를 받은 뒤 그리는 덩어리 */
type Block = { minH: number; maxH: number; draw: (c: Ctx, pal: CodePalette, x: number, y: number, h: number) => void };

const hOf = (t: Txt | null) => (t ? t.lines.length * t.size * t.lh : 0);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 낱말 단위로 줄을 나눈다 (적은 줄바꿈은 그대로). 한 낱말이 폭보다 길면 글자 단위로 */
function wrap(text: string, size: number, maxW: number, weight: Weight): string[] {
  const out: string[] = [];
  for (const para of text.split("\n").map((s) => s.trim()).filter(Boolean)) {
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

/** 빈 글이면 null. 한 줄짜리는 폭에 맞게 줄이고, 여러 줄은 maxLines 안에 들 때까지 줄인다 (글자는 빼지 않는다) */
function txt(text: string | undefined, size: number, min: number, maxW: number, maxLines: number, weight: Weight, lh = 1.2): Txt | null {
  const t = (text ?? "").trim();
  if (!t) return null;
  const w = maxW - SLACK;
  if (maxLines === 1) {
    const one = t.replace(/\s*\n\s*/g, " ");
    const width = measure(one, size, "gothic", weight);
    return { lines: [one], size: width > w ? Math.floor((size * w) / width) : size, weight, lh };
  }
  for (let s = size; s > min; s -= 2) {
    const lines = wrap(t, s, w, weight);
    if (lines.length <= maxLines) return { lines, size: s, weight, lh };
  }
  return { lines: wrap(t, min, w, weight), size: min, weight, lh };
}

function put(c: Ctx, pal: CodePalette, t: Txt | null, x: number, y: number, w: number, tone: Tone, align: Align, extra: { group?: string; decoration?: "line-through" } = {}) {
  if (!t) return;
  T(c, t.lines.join("\n"), x, y, t.size, pal[tone], { w, align, fontWeight: t.weight, lineHeight: t.lh, ...extra });
}

// ───────────────────────── 제목 · 줄 · 띠 ─────────────────────────

type Sizes = { label: number; head: number; line: number };
type Head = { label: Txt | null; head: Txt | null; gap: number; h: number };

function headOf(p: CodeLookInput, w: number, sz: Sizes, s: number): Head {
  const label = txt(p.label, sz.label * s, 0, w, 1, "700");
  const head = txt(p.headline, sz.head * s, sz.head * s * 0.55, w, 2, "800", 1.16);
  const gap = label && head ? sz.label * s * 0.6 : 0;
  return { label, head, gap, h: hOf(label) + gap + hOf(head) };
}
function drawHead(c: Ctx, pal: CodePalette, h: Head, x: number, y: number, w: number) {
  put(c, pal, h.label, x, y, w, "sub", "left");
  put(c, pal, h.head, x, y + hOf(h.label) + h.gap, w, "ink", "left");
}

/** 사장님이 적은 줄 (최대 3줄): 작은 점 + 글, 넉넉한 간격 */
type List = { rows: Txt[]; gap: number; indent: number; h: number };
function listOf(p: CodeLookInput, w: number, size: number, s: number): List | null {
  const sz = size * s;
  const indent = Math.round(sz * 0.9);
  const rows = p.lines
    .map((l) => txt(l, sz, sz * 0.78, w - indent, 2, "500", 1.35))
    .filter((t): t is Txt => t !== null)
    .slice(0, MAX_LINES);
  if (!rows.length) return null;
  const gap = sz * 0.55;
  return { rows, gap, indent, h: rows.reduce((a, r) => a + hOf(r), 0) + gap * (rows.length - 1) };
}
function drawList(c: Ctx, pal: CodePalette, l: List, x: number, y: number, w: number) {
  let yy = y;
  for (const r of l.rows) {
    const dot = r.size * 0.12;
    E(c, x + dot + 1, yy + (r.size * r.lh) / 2, dot, pal.sub);
    put(c, pal, r, x + l.indent, yy, w - l.indent, "ink", "left");
    yy += hOf(r) + l.gap;
  }
}

/** 주소는 전화와 한 줄에 들어갈 자리가 있을 때만 */
function contactLine(phone: string, address: string, size: number, w: number): string {
  const both = [phone, address].filter(Boolean).join("  ·  ");
  return measure(both, size, "gothic", "500") <= w - SLACK ? both : phone;
}

/** 아래 띠: 가는 선 위 · 왼쪽 가게 이름(그림 전체에서 한 번) + 전화·주소 · 오른쪽 기간. 다 비었으면 없음 */
function bandOf(p: CodeLookInput, w: number, s: number): { h: number; draw: (c: Ctx, pal: CodePalette, x: number, y: number) => void } | null {
  const shop = p.shop.trim();
  const period = p.period.trim();
  const small = 22 * s;
  const both = Boolean(period) && Boolean(shop || p.phone.trim() || p.address.trim());
  const mid = w * 0.04;
  const leftW = both ? w * 0.56 : w;
  const rightW = both ? w - leftW - mid : w;
  const shopT = txt(shop, 30 * s, 0, leftW, 1, "800");
  const contactT = txt(contactLine(p.phone.trim(), p.address.trim(), small, leftW), small, 0, leftW, 1, "500");
  const periodT = txt(period, 26 * s, 0, rightW, 1, "700");
  if (!shopT && !contactT && !periodT) return null;
  const inner = shopT && contactT ? 6 * s : 0;
  const leftH = hOf(shopT) + inner + hOf(contactT);
  const contentH = Math.max(leftH, hOf(periodT));
  const pad = 22 * s;
  return {
    h: pad + contentH,
    draw(c, pal, x, y) {
      R(c, x, y, w, 2, pal.sub, { opacity: 0.5, locked: true });
      const top = y + pad;
      const ly = top + (contentH - leftH) / 2;
      put(c, pal, shopT, x, ly, leftW, "ink", "left");
      put(c, pal, contactT, x, ly + hOf(shopT) + inner, leftW, "sub", "left");
      put(c, pal, periodT, x + w - rightW, top + (contentH - hOf(periodT)) / 2, rightW, "ink", leftH ? "right" : "left");
    },
  };
}

// ───────────────────────── 카드 ─────────────────────────

/** 추천 카드 자리: 3장이면 가운데, 2장이면 둘째, 1장이면 없음 */
const recommended = (n: number) => (n >= 2 ? 1 : -1);

function cardRect(c: Ctx, pal: CodePalette, i: number, n: number, x: number, y: number, w: number, h: number) {
  const rec = i === recommended(n) ? { stroke: pal.accent, strokeWidth: BORDER } : {};
  R(c, x, y, w, h, pal.panel, { id: `tier-card-${i}`, cornerRadius: RADIUS, group: `tier-${i}`, ...rec });
}

type CardText = { name: Txt | null; was: Txt | null; price: Txt | null };
/** 카드끼리 글 크기를 맞춘다: 가장 많이 줄어든 카드 크기로 모두 다시 짠다 (카드마다 크기가 달라 보이지 않게) */
function cardTexts(items: CodeItem[], nameW: number, priceW: number, sz: { name: number; was: number; price: number }): CardText[] {
  const minOf = (vals: (Txt | null)[], start: number) => Math.min(start, ...vals.map((t) => t?.size ?? start));
  const price = minOf(items.map((it) => txt(it.price, sz.price, 0, priceW, 1, "800", 1.15)), sz.price);
  const name = minOf(items.map((it) => txt(it.name, sz.name, sz.name * 0.72, nameW, 2, "700", 1.25)), sz.name);
  // 정가는 판매가보다 확실히 작게
  const was = minOf(items.map((it) => txt(it.was, Math.min(sz.was, price * 0.55), 0, priceW, 1, "500")), Math.min(sz.was, price * 0.55));
  return items.map((it) => ({
    name: txt(it.name, name, name, nameW, 2, "700", 1.25),
    was: txt(it.was, was, 0, priceW, 1, "500"),
    price: txt(it.price, price, 0, priceW, 1, "800", 1.15),
  }));
}
const lowGapOf = (t: CardText, g: number) => (t.was && t.price ? g : 0);
const lowOf = (t: CardText, g: number) => hOf(t.was) + lowGapOf(t, g) + hOf(t.price);

/** 카드가 자리를 받아 커지면 글도 같이 키운다 (최대 1.3배, 넘치면 원래 크기) — 큰 카드 안에 작은 글만 떠 있지 않게 */
const GROW = 1.3;
function grown<P extends { minH: number }>(plan: (f: number) => P, f: number, base: P, h: number): P {
  const big = plan(f * clamp(h / base.minH, 1, GROW));
  return big.minH <= h ? big : base;
}

/** 나란히 놓는 카드 2~3장: 위 이름 · 아래 정가(가운데 줄) → 판매가. 판매가 자리는 카드끼리 높이를 맞춘다 */
function sideCards(items: CodeItem[], rw: number, s: number): Block {
  const n = items.length;
  const gap = (rw * (n === 3 ? 0.03 : 0.04)) / 0.92; // 폭의 3% · 4% (카드 줄 전체가 폭의 92%일 때)
  const cw = (rw - gap * (n - 1)) / n;
  const padX = Math.max(14, cw * 0.08);
  const iw = cw - padX * 2;
  const plan = (f: number) => {
    const texts = cardTexts(items, iw, iw, { name: 28 * f, was: 24 * f, price: 52 * f });
    const lg = Math.max(6, 6 * f);
    const nameH = Math.max(...texts.map((t) => hOf(t.name)));
    const lowH = Math.max(...texts.map((t) => lowOf(t, lg)));
    const midGap = nameH && lowH ? Math.max(8, 18 * f) : 0;
    const contentH = nameH + midGap + lowH;
    return { texts, lg, contentH, minH: contentH + 28 * f * 2 };
  };
  const f0 = clamp(cw / 313, 0.8, 1.4) * s;
  const base = plan(f0);
  return {
    minH: base.minH,
    maxH: Math.max(base.minH, cw * 1.3),
    draw(c, pal, x, y, h) {
      const { texts, lg, contentH } = grown(plan, f0, base, h);
      texts.forEach((t, i) => {
        const cx = x + i * (cw + gap);
        const group = `tier-${i}`;
        cardRect(c, pal, i, n, cx, y, cw, h);
        const top = y + (h - contentH) / 2;
        put(c, pal, t.name, cx + padX, top, iw, "ink", "center", { group });
        const py = top + contentH - hOf(t.price);
        put(c, pal, t.price, cx + padX, py, iw, "accent", "center", { group });
        put(c, pal, t.was, cx + padX, py - lowGapOf(t, lg) - hOf(t.was), iw, "sub", "center", { group, decoration: "line-through" });
      });
    },
  };
}

/** 가로로 긴 카드 (1장일 때, 9:16 에서 쌓을 때): 왼쪽 이름 · 오른쪽 정가 → 판매가 */
function rowCards(items: CodeItem[], rw: number, s: number): Block {
  const n = items.length;
  const padX = 40 * s;
  const iw = rw - padX * 2;
  const mid = iw * 0.04;
  const nameW = iw * 0.52;
  const priceW = iw - nameW - mid;
  const gap = n > 1 ? 22 * s : 0;
  const plan = (f: number) => {
    const texts = cardTexts(items, nameW, priceW, { name: 38 * f, was: 28 * f, price: 64 * f });
    const lg = Math.max(6, 6 * f);
    const rowMin = 26 * f * 2 + Math.max(...texts.map((t) => Math.max(hOf(t.name), lowOf(t, lg))));
    return { texts, lg, minH: rowMin * n + gap * (n - 1) };
  };
  const base = plan(s);
  return {
    minH: base.minH,
    maxH: (base.minH - gap * (n - 1)) * 1.6 + gap * (n - 1),
    draw(c, pal, x, y, h) {
      const { texts, lg } = grown(plan, s, base, h);
      const rh = (h - gap * (n - 1)) / n;
      texts.forEach((t, i) => {
        const ry = y + i * (rh + gap);
        const group = `tier-${i}`;
        cardRect(c, pal, i, n, x, ry, rw, rh);
        put(c, pal, t.name, x + padX, ry + (rh - hOf(t.name)) / 2, nameW, "ink", "left", { group });
        const px = x + padX + nameW + mid;
        const ly = ry + (rh - lowOf(t, lg)) / 2;
        put(c, pal, t.was, px, ly, priceW, "sub", "right", { group, decoration: "line-through" });
        put(c, pal, t.price, px, ly + hOf(t.was) + lowGapOf(t, lg), priceW, "accent", "right", { group });
      });
    },
  };
}

const cardsOf = (items: CodeItem[], rw: number, stack: boolean, s: number): Block => (items.length === 1 || stack ? rowCards(items, rw, s) : sideCards(items, rw, s));

// ───────────────────────── 화면 비율별 배치 ─────────────────────────

/** 세로·정사각: 제목 → 줄 → 카드 → 띠. 남는 자리는 카드를 키우고, 나머지는 간격에 고르게 */
function vertical(c: Ctx, p: CodeLookInput, items: CodeItem[], W: number, H: number) {
  const pal = p.palette;
  const M = W * 0.04; // 카드 줄이 폭의 92% (카드 44%·간격 4%) 가 되는 여백
  const inner = W - M * 2;
  const ratio = H / W;
  const tall = ratio >= 1.6;
  const sz: Sizes = tall ? { label: 32, head: 120, line: 36 } : ratio < 1.15 ? { label: 28, head: 88, line: 30 } : { label: 30, head: 104, line: 34 };
  const top = H * 0.06;
  const bottom = H * 0.035;
  for (const s of SCALES) {
    const last = s === SCALES[SCALES.length - 1];
    const head = headOf(p, inner, sz, s);
    const list = listOf(p, inner, sz.line, s);
    const cards = items.length ? cardsOf(items, inner, tall, s) : null;
    const band = bandOf(p, inner, s);
    const bandTop = H - bottom - (band?.h ?? 0);
    const minGap = H * 0.026 * s;

    const blocks: { h: number; grow: number; draw: (y: number, h: number) => void }[] = [];
    if (list) blocks.push({ h: list.h, grow: 0, draw: (y) => drawList(c, pal, list, M, y, inner) });
    if (cards) {
      // 줄이 없으면 카드를 더 키워 빈 구멍이 생기지 않게
      const share = tall ? (list ? 0.4 : 0.5) : list ? 0.27 : 0.36;
      const cap = Math.max(cards.minH, Math.min(cards.maxH, H * share));
      blocks.push({ h: cards.minH, grow: cap - cards.minH, draw: (y, h) => cards.draw(c, pal, M, y, h) });
    }

    if (!blocks.length) {
      // 제목만: 띠 위 빈자리의 가운데보다 조금 위
      if (head.h > bandTop - top && !last) continue;
      drawHead(c, pal, head, M, top + Math.max(0, (bandTop - top - head.h) * 0.4), inner);
      band?.draw(c, pal, M, bandTop);
      return;
    }

    // 간격: 제목 → 첫 덩어리 · 덩어리 사이 · 마지막 덩어리 → 띠 (띠 앞은 조금 좁게)
    const weights = [...(head.h ? [1] : []), ...blocks.slice(1).map(() => 1), 0.6];
    const avail = bandTop - top - head.h;
    const need = blocks.reduce((a, b) => a + b.h, 0) + weights.length * minGap;
    if (need > avail && !last) continue;
    let slack = Math.max(0, avail - need);
    for (const b of blocks) {
      const g = Math.min(b.grow, slack * (list ? 0.45 : 0.75));
      b.h += g;
      slack -= g;
    }
    const sumW = weights.reduce((a, b) => a + b, 0);
    const gaps = weights.map((w) => minGap + (slack * w) / sumW);

    let y = top;
    let gi = 0;
    drawHead(c, pal, head, M, y, inner);
    y += head.h;
    if (head.h) y += gaps[gi++];
    blocks.forEach((b, i) => {
      if (i > 0) y += gaps[gi++];
      b.draw(y, b.h);
      y += b.h;
    });
    band?.draw(c, pal, M, bandTop);
    return;
  }
}

/** 가로 16:9: 왼쪽 제목 + 줄, 오른쪽 카드, 아래 띠는 폭 전체. 왼쪽·오른쪽은 각각 위아래 가운데 */
function wide(c: Ctx, p: CodeLookInput, items: CodeItem[], W: number, H: number) {
  const pal = p.palette;
  const M = H * 0.08;
  const top = H * 0.08;
  const bottom = H * 0.06;
  const inner = W - M * 2;
  const n = items.length;
  const leftW = n ? inner * 0.42 : inner;
  const colGap = n ? inner * 0.06 : 0;
  const rw = inner - leftW - colGap;
  const sz: Sizes = { label: 28, head: 92, line: 30 };
  for (const s of SCALES) {
    const last = s === SCALES[SCALES.length - 1];
    const head = headOf(p, leftW, sz, s);
    const list = listOf(p, leftW, sz.line, s);
    const listGap = head.h && list ? 40 * s : 0;
    const leftH = head.h + listGap + (list?.h ?? 0);
    const cards = n ? cardsOf(items, rw, false, s) : null;
    const band = bandOf(p, inner, s);
    const bandTop = H - bottom - (band?.h ?? 0);
    const span = (band ? bandTop - H * 0.05 : bandTop) - top;
    if ((leftH > span || (cards?.minH ?? 0) > span) && !last) continue;
    const ly = top + Math.max(0, (span - leftH) / 2);
    drawHead(c, pal, head, M, ly, leftW);
    if (list) drawList(c, pal, list, M, ly + head.h + listGap, leftW);
    if (cards) {
      const ch = Math.max(cards.minH, Math.min(cards.maxH, span));
      cards.draw(c, pal, M + leftW + colGap, top + Math.max(0, (span - ch) / 2), ch);
    }
    band?.draw(c, pal, M, bandTop);
    return;
  }
}

export const composePriceTier: CodeLookCompose = (p, size): SetItem => {
  const k = Math.min(size.width, size.height) / BASE;
  const W = size.width / k;
  const H = size.height / k;
  const c: Ctx = { k, L: [], n: 0 };
  const items = p.items.filter((it) => it.name.trim() || it.price.trim()).slice(0, TIER_MAX_CARDS);
  (W / H > 1.2 ? wide : vertical)(c, p, items, W, H);
  const bg: Layer = { id: "bg", kind: "rect", x: 0, y: 0, width: size.width, height: size.height, fill: p.palette.bg, locked: true, stretch: true };
  return { size, background: p.palette.bg, layers: [bg, ...c.L] };
};
