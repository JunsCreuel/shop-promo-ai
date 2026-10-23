import { SHAPES, type BannerSize, type Fill, type FontKey, type ImageLayer, type Layer, type PathLayer, type TextLayer } from "../banner-editor/templates";
import type { AiCopy, Content } from "./copy";
import type { Audience, AutoOptions, Purpose, ShopInput } from "./options";
import { PALETTES, withAccent, type Palette } from "./palettes";
import { buildContent } from "./copy";
import type { StylePreset } from "./presets";

/**
 * 자동 제작: 배치 틀 × 색 묶음 × 글을 조합해 편집기에서 그대로 고칠 수 있는 레이어를 만든다.
 * - 배치 틀은 크기(세로·가로·정사각)에 맞춰 사진 칸과 글 칸을 나눈다.
 * - 글은 글 칸 안에 위에서부터 쌓고, 넘치면 전체를 줄여 맞춘다.
 */

export type LayoutId = "arch" | "overlay" | "split" | "typo" | "card" | "band" | "editorial" | "board";

export const LAYOUT_LABELS: Record<LayoutId, string> = {
  arch: "아치 사진",
  overlay: "사진 전체",
  split: "사진 + 글 나누기",
  typo: "큰 글씨",
  card: "카드",
  band: "색 띠",
  editorial: "매거진",
  board: "메뉴판",
};

/** 용도별로 잘 맞는 배치 순서 (사진이 있을 때 / 없을 때) */
const PREFER: Record<Purpose, { photo: LayoutId[]; none: LayoutId[] }> = {
  open: { photo: ["arch", "overlay", "split", "card", "editorial", "band", "typo"], none: ["typo", "band", "editorial", "card", "arch"] },
  event: { photo: ["arch", "overlay", "editorial", "split", "card", "band", "typo"], none: ["typo", "band", "editorial", "card", "arch"] },
  welcome: { photo: ["card", "arch", "overlay", "split", "band", "typo"], none: ["typo", "band", "card", "editorial"] },
  price: { photo: ["board", "split", "band", "card"], none: ["board", "band", "typo", "card"] },
  holiday: { photo: ["typo", "band", "editorial", "card"], none: ["typo", "band", "editorial", "card"] },
  membership: { photo: ["board", "band", "split", "card"], none: ["board", "band", "typo", "card"] },
};

export type Variant = { key: string; layout: LayoutId; palette: Palette; background: string; layers: Layer[] };

/** 시안 4장. seed 를 바꾸면 다른 조합이 나온다 */
export function makeVariants(shop: ShopInput, opt: AutoOptions, size: BannerSize, seed: number): Variant[] {
  const pref = PREFER[opt.purpose][shop.photo ? "photo" : "none"];
  const pals = PALETTES[opt.mood];
  const out: Variant[] = [];
  for (let i = 0; i < 4; i++) {
    const layout = pref[(seed + i) % pref.length];
    const palette = withAccent(pals[(seed + i) % pals.length], opt.color);
    const content = buildContent(shop, opt, seed + i);
    const { background, layers } = compose(layout, content, palette, size, shop.photo, opt.audience, { textScale: opt.textScale, decor: opt.decor });
    out.push({ key: `${seed}-${i}-${layout}-${palette.id}`, layout, palette, background, layers });
  }
  return out;
}

export type SetItem = { size: BannerSize; background: string; layers: Layer[] };
export type DesignSet = { key: string; layout: LayoutId; palette: Palette; items: SetItem[] };

/**
 * 같은 디자인(배치 틀·색·문구)으로 여러 크기를 한 세트로 만든다. 세트 count 개.
 * seed 를 바꾸면 다른 조합이 나온다.
 */
export function makeSets(shop: ShopInput, opt: AutoOptions, sizes: BannerSize[], seed: number, count = 2, ai: AiCopy | null = null): DesignSet[] {
  const pref = PREFER[opt.purpose][shop.photo ? "photo" : "none"];
  const pals = PALETTES[opt.mood];
  return Array.from({ length: count }, (_, i) => {
    const n = seed * count + i;
    const layout = pref[n % pref.length];
    const palette = withAccent(pals[n % pals.length], opt.color);
    const content = buildContent(shop, opt, n, new Date(), ai);
    const items = sizes.map((size) => ({ size, ...compose(layout, content, palette, size, shop.photo, opt.audience, { textScale: opt.textScale, decor: opt.decor }) }));
    return { key: `${n}-${layout}-${palette.id}`, layout, palette, items };
  });
}

/** 지금 그리는 시안의 글자 배율·장식 정도 (compose 가 시작할 때 정한다) */
let LOOK: Look = { textScale: 1, decor: 1 };

// ───────────────────────── 글 쌓기 ─────────────────────────

type Box = { x: number; y: number; w: number; h: number };
type Align = TextLayer["align"];
type Block =
  | { kind: "text"; id: string; text: string; size: number; weight: TextLayer["fontWeight"]; font: FontKey; color: string; ls?: number; lh?: number; gap: number }
  | { kind: "pill"; id: string; text: string; size: number; font: FontKey; bg: string; color: string; gap: number }
  | { kind: "menu"; id: string; items: { name: string; price: string }[]; size: number; font: FontKey; color: string; priceColor: string; line: string; gap: number }
  | { kind: "rule"; id: string; width: number; thick: number; color: string; gap: number };

/** 한 줄 폭 어림 (한글 1em, 영문·숫자 0.6em, 공백 0.3em) */
function textWidth(t: string, size: number, ls = 0): number {
  let w = 0;
  for (const ch of t) w += (/[가-힣ㄱ-ㅎㅏ-ㅣ一-龥]/.test(ch) ? 1 : ch === " " ? 0.3 : 0.62) * size + ls;
  return w;
}
function textHeight(t: string, size: number, width: number, lh: number, ls = 0): number {
  const lines = t.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(textWidth(line, size, ls) / width)), 0);
  return lines * size * lh;
}

function blockHeight(b: Block, s: number, w: number): number {
  switch (b.kind) {
    case "text":
      return textHeight(b.text, b.size * s, w, b.lh ?? 1.25, (b.ls ?? 0) * s);
    case "pill":
      return b.size * s * 2.1;
    case "menu":
      return b.items.length * b.size * s * 2;
    case "rule":
      return b.thick * s;
  }
}

/** 글 칸(box) 안에 블록을 위에서부터 쌓는다. 넘치면 전체 크기를 줄인다 */
function stack(blocks: Block[], box: Box, align: Align, valign: "top" | "center" | "bottom" = "center", grow = 1.5): Layer[] {
  const total = (s: number) => blocks.reduce((h, b, i) => h + blockHeight(b, s, box.w) + (i ? b.gap * s : 0), 0);
  // 칸이 남으면 키우고(최대 grow 배), 넘치면 줄인다
  let s = Math.min(grow, Math.max(1, (box.h * 0.86) / total(1)));
  // 메뉴 줄은 이름과 가격이 한 줄에 겹치지 않을 만큼만 키운다
  for (const b of blocks) {
    if (b.kind !== "menu") continue;
    const need = Math.max(...b.items.map((m) => textWidth(m.name, b.size) + textWidth(m.price, b.size))) + b.size * 1.5;
    s = Math.min(s, Math.max(0.5, Math.min(box.w, b.size * 22 * s) / need));
  }
  for (let k = 0; k < 6 && total(s) > box.h; k++) s *= (box.h / total(s)) * 0.98;
  const H = total(s);
  let y = box.y + (valign === "top" ? 0 : valign === "bottom" ? box.h - H : (box.h - H) / 2);
  const layers: Layer[] = [];
  const r = Math.round;
  blocks.forEach((b, i) => {
    if (i) y += b.gap * s;
    const h = blockHeight(b, s, box.w);
    if (b.kind === "text") {
      layers.push({ id: b.id, kind: "text", text: b.text, x: r(box.x), y: r(y), width: r(box.w), fontSize: r(b.size * s), fontWeight: b.weight, font: b.font, fill: b.color, align, lineHeight: b.lh ?? 1.25, letterSpacing: b.ls ? b.ls * s : undefined });
    } else if (b.kind === "pill") {
      const fs = b.size * s;
      const pw = Math.min(box.w, textWidth(b.text, fs) + fs * 2.4);
      const px = align === "left" ? box.x : align === "right" ? box.x + box.w - pw : box.x + (box.w - pw) / 2;
      layers.push({ id: `${b.id}-bg`, kind: "rect", x: r(px), y: r(y), width: r(pw), height: r(h), fill: b.bg, cornerRadius: r(h / 2) });
      layers.push({ id: b.id, kind: "text", text: b.text, x: r(px), y: r(y + (h - fs * 1.2) / 2), width: r(pw), fontSize: r(fs), fontWeight: "700", font: b.font, fill: b.color, align: "center", lineHeight: 1.2 });
    } else if (b.kind === "menu") {
      const fs = b.size * s;
      const row = fs * 2;
      // 넓은 칸(현수막)에서 이름과 가격이 너무 멀어지지 않게 표 폭을 제한한다
      const mw = Math.min(box.w, fs * 22);
      const mx = align === "left" ? box.x : align === "right" ? box.x + box.w - mw : box.x + (box.w - mw) / 2;
      b.items.forEach((m, j) => {
        const ry = y + j * row;
        layers.push({ id: `${b.id}-n${j}`, kind: "text", text: m.name, x: r(mx), y: r(ry + (row - fs * 1.2) / 2), width: r(mw * 0.64), fontSize: r(fs), fontWeight: "500", font: b.font, fill: b.color, align: "left", lineHeight: 1.2 });
        layers.push({ id: `${b.id}-p${j}`, kind: "text", text: m.price, x: r(mx + mw * 0.4), y: r(ry + (row - fs * 1.2) / 2), width: r(mw * 0.6), fontSize: r(fs), fontWeight: "700", font: b.font, fill: b.priceColor, align: "right", lineHeight: 1.2 });
        if (j < b.items.length - 1) layers.push({ id: `${b.id}-l${j}`, kind: "rect", x: r(mx), y: r(ry + row - 1), width: r(mw), height: Math.max(2, r(fs * 0.05)), fill: b.line });
      });
    } else {
      const rw = b.width * s;
      const rx = align === "left" ? box.x : align === "right" ? box.x + box.w - rw : box.x + (box.w - rw) / 2;
      layers.push({ id: b.id, kind: "rect", x: r(rx), y: r(y), width: r(rw), height: Math.max(2, r(h)), fill: b.color });
    }
    y += h;
  });
  return layers;
}

/** 글 내용 → 블록. u 는 크기 단위(짧은 쪽 1080 기준), big 은 제목 키우기 */
function blocksFor(c: Content, pal: Palette, u: number, audience: Audience, colors: { ink: string; sub: string; accent: string; onAccent: string; line: string }, big = 1): Block[] {
  const a = (audience === "middle" ? 1.12 : 1) * LOOK.textScale;
  const ls = audience === "young" ? 12 : 8;
  const out: Block[] = [];
  out.push({ kind: "text", id: "label", text: c.label, size: 30 * u * a, weight: "500", font: "sans", color: colors.accent, ls: ls * u, gap: 0 });
  const titleSize = (c.title.length <= 8 ? 120 : c.title.length <= 16 ? 92 : 76) * u * big * a;
  out.push({ kind: "text", id: "title", text: c.title, size: titleSize, weight: "700", font: pal.titleFont, color: colors.ink, lh: 1.2, gap: 28 * u });
  if (c.sub) out.push({ kind: "text", id: "sub", text: c.sub, size: 38 * u * a, weight: "500", font: pal.bodyFont, color: colors.sub, lh: 1.4, gap: 24 * u });
  if (c.points?.length) out.push({ kind: "text", id: "points", text: c.points.map((p) => `✓ ${p}`).join("\n"), size: 36 * u * a, weight: "500", font: "sans", color: colors.ink, lh: 1.55, gap: 32 * u });
  if (c.menus) {
    out.push({ kind: "rule", id: "rule", width: 120 * u, thick: 4 * u, color: colors.accent, gap: 40 * u });
    out.push({ kind: "menu", id: "menu", items: c.menus.slice(0, 8), size: 38 * u * a, font: pal.bodyFont, color: colors.ink, priceColor: colors.accent, line: colors.line, gap: 32 * u });
  }
  if (c.offer) out.push({ kind: "pill", id: "offer", text: c.offer, size: 44 * u * a, font: "sans", bg: colors.accent, color: colors.onAccent, gap: 44 * u });
  if (c.period) out.push({ kind: "text", id: "period", text: c.period, size: 40 * u * a, weight: "500", font: "sans", color: colors.sub, gap: 24 * u });
  out.push({ kind: "text", id: "footer", text: c.footer, size: 30 * u * a, weight: "500", font: "sans", color: colors.sub, ls: 2 * u, gap: 48 * u });
  if (c.address) out.push({ kind: "text", id: "address", text: c.address, size: 26 * u * a, weight: "500", font: "sans", color: colors.sub, gap: 10 * u });
  return out;
}

// ───────────────────────── 장식 ─────────────────────────

function decorAt(pal: Palette, id: string, x: number, y: number, size: number, rot = 0, alt = false): Layer[] {
  if (LOOK.decor <= 0) return [];
  if (LOOK.decor >= 2 && !id.endsWith("+")) {
    // 많이: 같은 장식을 조금 크게 하고 옆에 하나 더
    return [...decorAt(pal, `${id}+`, x, y, size * 1.25, rot, alt), ...decorAt(pal, `${id}b+`, x + size * 1.1, y + size * 0.9, size * 0.6, rot + 25, !alt)];
  }
  const color = alt ? pal.soft : pal.accent;
  const P = (shape: keyof typeof SHAPES, xx: number, yy: number, sz: number, fill: string, rotation = 0, opacity = 1): PathLayer => ({ id: `${id}-${shape}-${Math.round(xx)}`, kind: "path", shape, x: Math.round(xx), y: Math.round(yy), width: Math.round(sz), height: Math.round(sz), fill, rotation, opacity });
  switch (pal.decor) {
    case "leaf":
      return [P("leaf", x, y, size, color, rot - 30), P("leaf", x + size * 0.7, y + size * 0.3, size * 0.7, pal.soft, rot + 10)];
    case "sparkle":
      return [P("sparkle", x, y, size * 0.8, color, 0), P("sparkle", x + size * 0.8, y + size * 0.6, size * 0.4, color, 0, 0.7)];
    case "heart":
      return [P("blob", x - size * 0.3, y - size * 0.2, size * 1.6, pal.soft, rot, 0.8), P("heart", x + size * 0.2, y + size * 0.2, size * 0.7, color, rot - 12)];
    case "blob":
      return [P("blob", x, y, size * 1.6, pal.soft, rot, 0.9)];
    default:
      return [];
  }
}

// ───────────────────────── 배치 틀 ─────────────────────────

function photoLayer(src: string | null, x: number, y: number, w: number, h: number, extra: Partial<ImageLayer> = {}): ImageLayer {
  return { id: "photo", kind: "image", src, x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h), ...extra };
}
function bgLayer(W: number, H: number, fill: Fill): Layer {
  return { id: "bg", kind: "rect", x: 0, y: 0, width: W, height: H, fill, locked: true, stretch: true };
}

export type Look = { textScale: number; decor: number };

export function compose(layout: LayoutId, c: Content, pal: Palette, size: BannerSize, photo: string | null, audience: Audience, look: Look = { textScale: 1, decor: 1 }): { background: string; layers: Layer[] } {
  LOOK = look;
  const W = size.width;
  const H = size.height;
  const u = Math.min(W, H) / 1080;
  const land = W / H > 1.6;
  const square = !land && H / W < 1.2;
  const bgSolid = typeof pal.bg === "string" ? pal.bg : pal.bg.from;
  const base = { ink: pal.ink, sub: pal.sub, accent: pal.accent, onAccent: pal.onAccent, line: pal.soft };
  const L: Layer[] = [bgLayer(W, H, pal.bg)];
  // 가로형은 글자를 짧은 쪽 기준보다 키운다
  const uu = land ? u * 1.15 : u;
  // 가로형은 글 칸이 넓어서 더 키울 수 있게
  const st = (b: Block[], box: Box, al: Align, va: "top" | "center" | "bottom" = "center") => stack(b, box, al, va, land ? 2 : 1.5);

  switch (layout) {
    case "arch": {
      if (land) {
        const pw = H * 0.78;
        L.push({ id: "soft", kind: "ellipse", x: Math.round(W - H * 0.9), y: Math.round(-H * 0.4), width: Math.round(H * 1.2), height: Math.round(H * 1.2), fill: pal.soft, opacity: 0.6 });
        L.push(photoLayer(photo, H * 0.14, H * 0.1, pw, H * 0.8, { cornerRadius: [pw / 2, pw / 2, 24 * u, 24 * u] }));
        L.push(...decorAt(pal, "d1", H * 0.04, H * 0.66, 150 * u));
        L.push(...st(blocksFor(c, pal, uu, audience, base), { x: H * 1.12, y: H * 0.1, w: W - H * 1.12 - H * 0.2, h: H * 0.8 }, "left"));
      } else {
        const pw = W * 0.7;
        const ph = square ? H * 0.36 : H * 0.4;
        L.push({ id: "soft", kind: "ellipse", x: Math.round(W * 0.6), y: Math.round(-W * 0.2), width: Math.round(W * 0.6), height: Math.round(W * 0.6), fill: pal.soft, opacity: 0.6 });
        L.push(photoLayer(photo, (W - pw) / 2, H * 0.07, pw, ph, { cornerRadius: [pw / 2, pw / 2, 24 * u, 24 * u] }));
        L.push(...decorAt(pal, "d1", W * 0.08, H * 0.07 + ph - 120 * u, 140 * u));
        L.push(...st(blocksFor(c, pal, u, audience, base), { x: W * 0.08, y: H * 0.07 + ph + 40 * u, w: W * 0.84, h: H - (H * 0.07 + ph + 40 * u) - H * 0.05 }, "center"));
      }
      break;
    }
    case "overlay": {
      L.push(photoLayer(photo, 0, 0, W, H));
      const white = { ink: "#ffffff", sub: "rgba(255,255,255,0.85)", accent: pal.accent === "#ffffff" ? "#ffffff" : pal.accent, onAccent: pal.onAccent, line: "rgba(255,255,255,0.35)" };
      const labelSafe = { ...white, accent: "#ffffff" };
      if (land) {
        L.push({ id: "scrim", kind: "rect", x: 0, y: 0, width: W, height: H, fill: { from: "rgba(0,0,0,0.72)", to: "rgba(0,0,0,0)", dir: "horizontal" } });
        const bl = blocksFor(c, pal, uu, audience, white).map((b) => (b.id === "label" && b.kind === "text" ? { ...b, color: labelSafe.accent } : b));
        L.push(...st(bl, { x: H * 0.18, y: H * 0.12, w: W * 0.5, h: H * 0.76 }, "left"));
      } else {
        L.push({ id: "scrim", kind: "rect", x: 0, y: Math.round(H * 0.3), width: W, height: Math.round(H * 0.7), fill: { from: "rgba(0,0,0,0)", to: "rgba(0,0,0,0.75)", dir: "vertical" } });
        const bl = blocksFor(c, pal, u, audience, white).map((b) => (b.id === "label" && b.kind === "text" ? { ...b, color: labelSafe.accent } : b));
        L.push(...st(bl, { x: W * 0.08, y: H * 0.42, w: W * 0.84, h: H * 0.52 }, "left", "bottom"));
      }
      break;
    }
    case "split": {
      if (land) {
        L.push(photoLayer(photo, 0, 0, W * 0.4, H));
        L.push({ id: "bar", kind: "rect", x: Math.round(W * 0.4), y: 0, width: Math.round(14 * u), height: H, fill: pal.accent });
        L.push(...st(blocksFor(c, pal, uu, audience, base), { x: W * 0.46, y: H * 0.1, w: W * 0.48, h: H * 0.8 }, "left"));
      } else {
        const ph = square ? H * 0.42 : H * 0.46;
        L.push(photoLayer(photo, 0, 0, W, ph));
        L.push({ id: "bar", kind: "rect", x: Math.round(W * 0.08), y: Math.round(ph - 10 * u), width: Math.round(W * 0.3), height: Math.round(20 * u), fill: pal.accent });
        L.push(...decorAt(pal, "d1", W * 0.78, H - 220 * u, 140 * u, 0, true));
        L.push(...st(blocksFor(c, pal, u, audience, base), { x: W * 0.08, y: ph + 70 * u, w: W * 0.84, h: H - ph - 70 * u - H * 0.05 }, "left", "top"));
      }
      break;
    }
    case "typo": {
      const inset = 44 * u;
      L.push({ id: "frame", kind: "rect", x: Math.round(inset), y: Math.round(inset), width: Math.round(W - inset * 2), height: Math.round(H - inset * 2), fill: "rgba(0,0,0,0)", stroke: pal.accent, strokeWidth: Math.max(2, Math.round(3 * u)) });
      L.push(...decorAt(pal, "d1", W - inset - 230 * u, inset + 40 * u, 170 * u, 20));
      L.push(...decorAt(pal, "d2", inset + 40 * u, H - inset - 230 * u, 150 * u, -20, true));
      const box = land ? { x: W * 0.12, y: H * 0.14, w: W * 0.76, h: H * 0.72 } : { x: W * 0.12, y: H * 0.12, w: W * 0.76, h: H * 0.76 };
      L.push(...st(blocksFor(c, pal, uu, audience, base, 1.25), box, "center"));
      break;
    }
    case "card": {
      L[0] = bgLayer(W, H, pal.accent);
      const cardColors = { ...base, accent: pal.accent, line: pal.soft };
      if (land) {
        const cx = H * 0.12;
        L.push({ id: "card", kind: "rect", x: Math.round(cx), y: Math.round(H * 0.1), width: Math.round(W - cx * 2), height: Math.round(H * 0.8), fill: pal.surface === pal.accent ? "#ffffff" : pal.surface, cornerRadius: Math.round(28 * u) });
        const d = H * 0.56;
        L.push(photoLayer(photo, cx + H * 0.12, (H - d) / 2, d, d, { cornerRadius: d / 2 }));
        L.push(...st(blocksFor(c, pal, uu, audience, cardColors), { x: cx + H * 0.82, y: H * 0.16, w: W - cx * 2 - H * 0.98, h: H * 0.68 }, "left"));
      } else {
        const m = W * 0.07;
        L.push({ id: "card", kind: "rect", x: Math.round(m), y: Math.round(m), width: Math.round(W - m * 2), height: Math.round(H - m * 2), fill: pal.surface === pal.accent ? "#ffffff" : pal.surface, cornerRadius: Math.round(28 * u) });
        const d = Math.min(W * 0.36, H * 0.24);
        L.push(photoLayer(photo, (W - d) / 2, m + H * 0.05, d, d, { cornerRadius: d / 2, stroke: pal.accent, strokeWidth: Math.round(6 * u) }));
        L.push(...decorAt(pal, "d1", W - m - 200 * u, m + 30 * u, 130 * u));
        const top = m + H * 0.05 + d + 40 * u;
        L.push(...st(blocksFor(c, pal, u, audience, cardColors), { x: m + W * 0.07, y: top, w: W - (m + W * 0.07) * 2, h: H - m - top - H * 0.04 }, "center"));
      }
      break;
    }
    case "band": {
      const all = blocksFor(c, pal, uu, audience, base);
      const rest = all.filter((b) => b.id !== "label" && b.id !== "title").map((b, i) => (i === 0 ? { ...b, gap: 0 } : b));
      const onBand = { ...base, ink: pal.onAccent, accent: pal.onAccent };
      const headOn = blocksFor(c, pal, uu, audience, onBand).filter((b) => b.id === "label" || b.id === "title");
      if (land) {
        const bw = W * 0.4;
        L.push({ id: "band", kind: "rect", x: 0, y: 0, width: Math.round(bw), height: H, fill: pal.accent });
        L.push(...decorAt({ ...pal, accent: pal.onAccent }, "d1", bw - 260 * u, H - 260 * u, 160 * u, 0, true));
        L.push(...st(headOn, { x: H * 0.18, y: H * 0.12, w: bw - H * 0.3, h: H * 0.76 }, "left"));
        L.push(...st(rest, { x: bw + H * 0.18, y: H * 0.12, w: W - bw - H * 0.36, h: H * 0.76 }, "left"));
      } else {
        const bh = H * (c.menus ? 0.3 : 0.4);
        L.push({ id: "band", kind: "rect", x: 0, y: 0, width: W, height: Math.round(bh), fill: pal.accent });
        L.push({ id: "wave", kind: "path", shape: "wave", x: 0, y: Math.round(bh - W * 0.12), width: W, height: Math.round(W * 0.2), fill: bgSolid, opacity: 1 });
        L.push(...st(headOn, { x: W * 0.08, y: H * 0.05, w: W * 0.84, h: bh - H * 0.1 }, "center"));
        L.push(...st(rest, { x: W * 0.1, y: bh + 60 * u, w: W * 0.8, h: H - bh - 60 * u - H * 0.06 }, "center"));
      }
      break;
    }
    case "editorial": {
      if (land) {
        L.push({ id: "bar", kind: "rect", x: Math.round(H * 0.14), y: Math.round(H * 0.14), width: Math.round(10 * u), height: Math.round(H * 0.72), fill: pal.accent });
        L.push(...st(blocksFor(c, pal, uu, audience, base, 1.1), { x: H * 0.24, y: H * 0.12, w: W * 0.5, h: H * 0.76 }, "left"));
        L.push(photoLayer(photo, W - H * 1.1, H * 0.12, H * 0.96, H * 0.76, { cornerRadius: 24 * u }));
      } else {
        L.push({ id: "bar", kind: "rect", x: Math.round(W * 0.08), y: Math.round(H * 0.07), width: Math.round(10 * u), height: Math.round(H * 0.2), fill: pal.accent });
        const ph = H * 0.26;
        L.push(photoLayer(photo, W * 0.44, H - ph - H * 0.06, W * 0.48, ph, { cornerRadius: 24 * u }));
        L.push(...decorAt(pal, "d1", W * 0.08, H - 260 * u, 150 * u, 0, true));
        L.push(...st(blocksFor(c, pal, u, audience, base, 1.15), { x: W * 0.14, y: H * 0.07, w: W * 0.78, h: H - ph - H * 0.2 }, "left", "top"));
      }
      break;
    }
    case "board": {
      const inset = 56 * u;
      L.push({ id: "frame", kind: "rect", x: Math.round(inset), y: Math.round(inset), width: Math.round(W - inset * 2), height: Math.round(H - inset * 2), fill: pal.surface, cornerRadius: Math.round(20 * u), stroke: pal.soft, strokeWidth: Math.round(2 * u) });
      if (land) {
        const pw = photo ? H * 0.7 : 0;
        if (photo) L.push(photoLayer(photo, inset + H * 0.1, (H - pw) / 2, pw, pw, { cornerRadius: 20 * u }));
        L.push(...st(blocksFor(c, pal, uu, audience, base), { x: inset + H * 0.1 + pw + (photo ? H * 0.12 : 0), y: H * 0.14, w: W - inset * 2 - H * 0.2 - pw - (photo ? H * 0.12 : 0), h: H * 0.72 }, "left"));
      } else {
        const ph = photo ? H * 0.2 : 0;
        if (photo) L.push(photoLayer(photo, inset + 40 * u, inset + 40 * u, W - (inset + 40 * u) * 2, ph, { cornerRadius: 16 * u }));
        const top = inset + 40 * u + (photo ? ph + 50 * u : 30 * u);
        L.push(...decorAt(pal, "d1", W - inset - 190 * u, photo ? top - 40 * u : inset + 30 * u, 120 * u));
        L.push(...st(blocksFor(c, pal, u, audience, base), { x: W * 0.12, y: top, w: W * 0.76, h: H - top - inset - 40 * u }, "center", "top"));
      }
      break;
    }
  }
  return { background: bgSolid, layers: L };
}

// ───────────────────────── 스타일 프리셋 (AI 배경 그림) ─────────────────────────

/**
 * 스타일 프리셋 시안: 맨 아래 AI 배경 그림(꽉 차게), 글 쪽에 대비용 그라데이션, 그 위에 고칠 수 있는 글씨.
 * image 가 아직 없으면 색 묶음 바탕으로 미리 보여 준다.
 * 가이드 8장: 배경과 글의 대비가 부족할 수 있으니 글 쪽에는 항상 반투명 그라데이션을 깐다.
 */
export function composeStyled(style: StylePreset, c: Content, pal: Palette, size: BannerSize, image: string | null, audience: Audience, look: Look = { textScale: 1, decor: 1 }, accentOverride: string | null = null): { background: string; layers: Layer[] } {
  LOOK = { ...look, decor: 0 };
  if (style.layout) return composeTrend(style, c, size, image, accentOverride);
  const W = size.width;
  const H = size.height;
  const u = Math.min(W, H) / 1080;
  const land = W / H > 1.6;
  const area = style.textArea[land ? "landscape" : "portrait"];
  const bgSolid = typeof pal.bg === "string" ? pal.bg : pal.bg.from;
  const light = style.tone === "light";
  const L: Layer[] = [bgLayer(W, H, image ? bgSolid : { from: pal.soft, to: bgSolid, dir: "diagonal" })];
  if (image) L.push(photoLayer(image, 0, 0, W, H));

  // 정보가 많으면(메뉴·장점) 글 칸을 키우고 바탕을 더 짙게 깐다 (사진은 조금 덜 보여도 정보가 다 들어가게)
  const rich = Boolean(c.menus?.length || c.points?.length);
  const frac = rich ? 0.58 : 0.42;
  const solid = light ? (rich ? "rgba(0,0,0,0.78)" : "rgba(0,0,0,0.66)") : rich ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.82)";
  const clear = light ? "rgba(0,0,0,0)" : "rgba(255,255,255,0)";
  const r = Math.round;
  const scrimH = Math.min(1, frac + 0.18);
  if (area === "top") L.push({ id: "scrim", kind: "rect", x: 0, y: 0, width: W, height: r(H * scrimH), fill: { from: solid, to: clear, dir: "vertical" } });
  if (area === "bottom") L.push({ id: "scrim", kind: "rect", x: 0, y: r(H * (1 - scrimH)), width: W, height: r(H * scrimH), fill: { from: clear, to: solid, dir: "vertical" } });
  if (area === "left") L.push({ id: "scrim", kind: "rect", x: 0, y: 0, width: r(W * 0.62), height: H, fill: { from: solid, to: clear, dir: "horizontal" } });
  if (area === "right") L.push({ id: "scrim", kind: "rect", x: r(W * 0.38), y: 0, width: r(W * 0.62), height: H, fill: { from: clear, to: solid, dir: "horizontal" } });

  const colors = light
    ? { ink: "#ffffff", sub: "rgba(255,255,255,0.88)", accent: pal.accent, onAccent: pal.onAccent, line: "rgba(255,255,255,0.35)" }
    : { ink: "#1a1a1a", sub: "#4a4a4a", accent: pal.accent, onAccent: pal.onAccent, line: "rgba(0,0,0,0.15)" };
  const typed: Palette = { ...pal, titleFont: style.titleFont, bodyFont: style.bodyFont };
  const uu = land ? u * 1.15 : u;
  const blocks = blocksFor(c, typed, uu, audience, colors, 1.15).map((b) => (b.id === "label" && b.kind === "text" ? { ...b, color: light ? "#ffffff" : pal.accent } : b));
  const box =
    area === "top"
      ? { x: W * 0.08, y: H * 0.06, w: W * 0.84, h: H * frac }
      : area === "bottom"
        ? { x: W * 0.08, y: H * (0.94 - frac), w: W * 0.84, h: H * frac }
        : area === "left"
          ? { x: H * 0.16, y: H * 0.12, w: W * 0.42, h: H * 0.76 }
          : { x: W * 0.56, y: H * 0.12, w: W * 0.44 - H * 0.16, h: H * 0.76 };
  // 정보가 많으면 글 칸을 다 채울 만큼 키운다 (작은 글자가 한쪽에만 몰리지 않게)
  L.push(...stack(blocks, box, "left", area === "bottom" ? "bottom" : area === "top" ? "top" : "center", land ? 2 : rich ? 2.4 : 1.5));
  return { background: bgSolid, layers: L };
}

// ───────────────────────── 트렌디 배치 (pop · sport · glow · clean) ─────────────────────────

/** 광고에서 읽기 쉬운 가격: 70,000원 → 7만원, 15,000원 → 1.5만원 (딱 떨어지지 않으면 그대로) */
export function shortWon(price: string): string {
  const n = Number(price.replace(/[^\d]/g, ""));
  if (!n || !/원$/.test(price.trim()) || n < 10000) return price;
  const man = n / 10000;
  if (Number.isInteger(man)) return `${man.toLocaleString("ko-KR")}만원`;
  if (Number.isInteger(man * 10)) return `${man.toFixed(1)}만원`;
  return price;
}

/** 가장 긴 줄이 폭 w 를 꽉 채우는 글자 크기 (max 를 넘지 않게) */
function fitFont(text: string, w: number, max: number): number {
  const widest = Math.max(...text.split("\n").map((l) => textWidth(l, 1)), 1);
  return Math.min(max, (w * 0.98) / widest);
}

/**
 * 요즘 배너처럼: 사진을 배경으로 깔지 않고 단색·그라데이션 판 위에 초대형 글자 + 스티커 + 사진을 따로 놓는다.
 * 글은 모두 고칠 수 있는 레이어. 가격·전화·혜택은 Content(사장님 정보) 그대로.
 */
export function composeTrend(style: StylePreset, c: Content, size: BannerSize, image: string | null, accentOverride: string | null = null): { background: string; layers: Layer[] } {
  const kind = style.layout!;
  const sc = { ...style.scheme!, ...(accentOverride ? { accent: accentOverride } : {}) };
  const W = size.width;
  const H = size.height;
  const u = Math.min(W, H) / 1080;
  const land = W / H > 1.6;
  const r = Math.round;
  const L: Layer[] = [bgLayer(W, H, sc.bg2 ? { from: sc.bg, to: sc.bg2, dir: "vertical" } : sc.bg)];
  const titleFont = style.titleFont;
  // 본문은 요즘 많이 쓰는 고딕 (Pretendard·SUIT·원티드 산스, 스타일마다 다름)
  const bodyFont: FontKey = style.bodyFont;
  const lines = c.title.split("\n").filter(Boolean);
  const text = (id: string, t: string, x: number, y: number, w: number, fs: number, font: FontKey, fill: string, align: Align = "left", weight: TextLayer["fontWeight"] = "400", extra: Partial<TextLayer> = {}): TextLayer => ({
    id, kind: "text", text: t, x: r(x), y: r(y), width: r(w), fontSize: r(fs), fontWeight: font === "sans" || font === "gothic" || font === "suit" || font === "wanted" ? weight : "400", font, fill, align, lineHeight: 1.15, ...extra,
  });
  const path = (id: string, shape: PathLayer["shape"], x: number, y: number, s: number, fill: string, rotation = 0, h = s): PathLayer => ({ id, kind: "path", shape, x: r(x), y: r(y), width: r(s), height: r(h), fill, rotation });
  const pillBox = (id: string, t: string, cx: number, y: number, fs: number, fill: string, stroke: string | null, color: string, font: FontKey = bodyFont, alignLeftX: number | null = null): number => {
    const pw = textWidth(t, fs) + fs * 2.2;
    const ph = fs * 2;
    const x = alignLeftX ?? cx - pw / 2;
    L.push({ id: `${id}-bg`, kind: "rect", x: r(x), y: r(y), width: r(pw), height: r(ph), fill, cornerRadius: r(ph / 2), ...(stroke ? { stroke, strokeWidth: Math.max(2, r(fs * 0.08)) } : {}) });
    L.push(text(id, t, x, y + (ph - fs * 1.15) / 2, pw, fs, font, color, "center", "700"));
    return ph;
  };
  /** 제목: 줄마다 따로 (pop·clean 은 둘째 줄, glow 는 첫 줄을 강조색) */
  const headline = (box: Box, align: Align) => {
    const lh = 1.08;
    const fs = Math.min(fitFont(lines.join("\n"), box.w, 260 * u), box.h / (lines.length * lh));
    const hl = kind === "glow" ? 0 : 1;
    lines.forEach((ln, i) => {
      const big = kind === "glow" && i === lines.length - 1 ? 1.12 : 1;
      const f = Math.min(fs * big, fitFont(ln, box.w, 400 * u));
      L.push(text(`title-${i}`, ln, box.x, box.y + i * fs * lh, box.w, f, titleFont, lines.length > 1 && i === hl ? sc.accent : sc.ink, align, "700", { lineHeight: lh }));
    });
    return lines.length * fs * lh;
  };
  /**
   * 정보 칸 (문서 같은 목록·표 대신): 장점은 알약 태그, 메뉴는 가격 타일(작은 이름 + 큰 가격), 기간은 강조 배지.
   * 칸 높이에 맞춰 전체 크기를 키우거나 줄인다.
   */
  const infoVisual = (box: Box, align: Align) => {
    const dark = kind !== "clean";
    let withSub = Boolean(c.sub);
    const chips = (c.points ?? []).slice(0, 4);
    const tiles = (c.menus ?? []).slice(0, 4).map((m) => ({ name: m.name, price: shortWon(m.price) }));
    const cols = tiles.length === 4 ? 2 : Math.max(1, tiles.length);
    const layoutAt = (k: number) => {
      const out: Layer[] = [];
      let yy = 0;
      const gapY = 30 * u * k;
      // 부제: 한 줄짜리 짧은 말 (자리가 모자라면 뺀다)
      if (c.sub && withSub) {
        const fs = 38 * u * k;
        const h = textHeight(c.sub, fs, box.w, 1.3);
        out.push(text("sub", c.sub, box.x, box.y + yy, box.w, fs, bodyFont, sc.sub, align, "500", { lineHeight: 1.3 }));
        yy += h + gapY;
      }
      // 장점 알약 태그 (줄바꿈해서 흐르게)
      if (chips.length) {
        const fs = 34 * u * k;
        const ph = fs * 2.1;
        const gx = fs * 0.5;
        const rows: { t: string; w: number }[][] = [[]];
        let rowW = 0;
        for (const t of chips) {
          const w = textWidth(t, fs) + fs * 1.8;
          if (rowW && rowW + gx + w > box.w) {
            rows.push([]);
            rowW = 0;
          }
          rows[rows.length - 1].push({ t, w });
          rowW += (rowW ? gx : 0) + w;
        }
        rows.forEach((row, ri) => {
          const total = row.reduce((n, it, i) => n + it.w + (i ? gx : 0), 0);
          let x = align === "center" ? box.x + (box.w - total) / 2 : box.x;
          for (const [i, it] of row.entries()) {
            const id = `chip-${ri}-${i}`;
            const filled = kind === "sport";
            out.push({ id: `${id}-bg`, kind: "rect", x: r(x), y: r(box.y + yy), width: r(it.w), height: r(ph), cornerRadius: r(ph / 2), fill: filled ? sc.accent : dark ? "rgba(255,255,255,0.08)" : "#ffffff", stroke: filled ? undefined : dark ? "rgba(255,255,255,0.45)" : sc.ink, strokeWidth: filled ? undefined : Math.max(2, r(2.5 * u * k)) });
            out.push(text(id, it.t, x, box.y + yy + (ph - fs * 1.15) / 2, it.w, fs, bodyFont, filled ? sc.onAccent : sc.ink, "center", "700"));
            x += it.w + gx;
          }
          yy += ph + (ri < rows.length - 1 ? fs * 0.45 : 0);
        });
        yy += gapY;
      }
      // 가격 타일
      if (tiles.length) {
        const gx = 20 * u * k;
        // 타일이 가로로 너무 길어지지 않게 (현수막)
        const tw = Math.min((box.w - gx * (cols - 1)) / cols, 300 * u * k);
        const fsN = 32 * u * k;
        const fsP = Math.min(76 * u * k, ...tiles.map((t) => fitFont(t.price, tw * 0.84, 200 * u)));
        const th = fsN * 1.3 + fsP * 1.2 + 44 * u * k;
        const rowsN = Math.ceil(tiles.length / cols);
        tiles.forEach((t, i) => {
          const rowW = cols * tw + (cols - 1) * gx;
          const tx = (align === "center" ? box.x + (box.w - rowW) / 2 : box.x) + (i % cols) * (tw + gx);
          const ty = box.y + yy + Math.floor(i / cols) * (th + gx);
          out.push({ id: `tile-${i}-bg`, kind: "rect", x: r(tx), y: r(ty), width: r(tw), height: r(th), cornerRadius: r(26 * u * k), fill: dark ? "rgba(255,255,255,0.10)" : "#ffffff", stroke: dark ? undefined : "rgba(0,0,0,0.12)", strokeWidth: dark ? undefined : Math.max(2, r(2 * u)) });
          out.push(text(`tile-${i}-n`, t.name, tx, ty + 22 * u * k, tw, fsN, bodyFont, sc.sub, "center", "700"));
          out.push(text(`tile-${i}-p`, t.price, tx, ty + 22 * u * k + fsN * 1.3, tw, fsP, kind === "sport" ? "bubble" : "heavy", sc.accent, "center"));
        });
        yy += rowsN * th + (rowsN - 1) * gx + gapY;
      }
      // 기간 배지
      if (c.period) {
        const fs = 36 * u * k;
        const pw = textWidth(c.period, fs) + fs * 2;
        const ph = fs * 2.1;
        const x = align === "center" ? box.x + (box.w - pw) / 2 : box.x;
        out.push({ id: "period-bg", kind: "rect", x: r(x), y: r(box.y + yy), width: r(pw), height: r(ph), cornerRadius: r(ph / 2), fill: sc.accent });
        out.push(text("period", c.period, x, box.y + yy + (ph - fs * 1.15) / 2, pw, fs, bodyFont, sc.onAccent, "center", "700"));
        yy += ph;
      } else yy -= gapY;
      return { out, h: Math.max(0, yy) };
    };
    let base = layoutAt(1);
    if (!base.out.length || box.h <= 0) return;
    if (withSub && box.h / base.h < 0.8) {
      withSub = false;
      base = layoutAt(1);
    }
    // 칸 높이에 맞춰 크기 조정 (최대 1.7배), 위아래 가운데
    const k = Math.max(0.45, Math.min(1.7, (box.h * 0.94) / Math.max(1, base.h)));
    const fin = layoutAt(k);
    const shift = Math.max(0, (box.h - fin.h) / 2);
    for (const l of fin.out) L.push({ ...l, y: Math.round(l.y + shift) } as Layer);
  };
  const footer = (box: Box, align: Align) => {
    const phone = c.phone ?? "";
    // 가게 이름·주소가 들어갈 자리를 빼고 남는 만큼만 전화번호를 키운다 (위 정보와 겹치지 않게)
    const fsP = phone ? Math.max(20 * u, Math.min(fitFont(phone, box.w * 0.9, 120 * u), (box.h - (c.name ? 60 * u : 0) - (c.address ? 36 * u : 0)) / 1.15)) : 0;
    let y = box.y + box.h - (phone ? fsP * 1.15 : 0) - (c.address ? 34 * u : 0);
    if (c.name) {
      L.push(text("name", c.name, box.x, y - 56 * u, box.w, 44 * u, kind === "sport" || kind === "glow" ? titleFont : "heavy", sc.ink, align));
    }
    if (phone) {
      L.push(text("phone", phone, box.x, y, box.w, fsP, kind === "sport" ? "bubble" : "heavy", kind === "glow" ? sc.accent : sc.ink, align));
      y += fsP * 1.15;
    }
    if (c.address) L.push(text("address", c.address, box.x, y + 4 * u, box.w, 28 * u, bodyFont, sc.sub, align, "500"));
  };
  /** 혜택 스티커: pop·clean 은 별 터짐, sport·glow 는 큰 글자 */
  const offerSticker = (cx: number, cy: number, d: number) => {
    if (!c.offer) return;
    L.push(path("burst", "burst", cx - d / 2, cy - d / 2, d, sc.accent, -8));
    const t = c.offer.length > 7 ? c.offer.replace(/^(.{2,8}?)\s/, "$1\n") : c.offer;
    L.push(text("offer", t, cx - d * 0.36, cy - d * 0.2, d * 0.72, fitFont(t, d * 0.62, d * 0.2), "heavy", sc.onAccent, "center", "700", { lineHeight: 1.1, rotation: 0 }));
  };
  const photoAt = (x: number, y: number, w: number, h: number, extra: Partial<ImageLayer> = {}) => L.push(photoLayer(image, x, y, w, h, extra));

  if (land) {
    // 가로(현수막): 왼쪽 큰 제목 · 가운데 사진 · 오른쪽 혜택·연락처
    const pad = H * 0.08;
    const leftW = W * 0.5;
    if (c.name) pillBox("brand", c.name, 0, pad, 34 * u, kind === "clean" ? "rgba(0,0,0,0)" : "rgba(255,255,255,0.0)", kind === "clean" ? sc.ink : sc.ink, sc.ink, bodyFont, pad);
    const th = headline({ x: pad, y: H * 0.2, w: leftW - pad, h: H * 0.36 }, "left");
    infoVisual({ x: pad, y: H * 0.2 + th + 24 * u, w: leftW - pad, h: H * 0.95 - (H * 0.2 + th + 24 * u) }, "left");
    const ph = H * 0.84;
    const pw = Math.min(W * 0.24, ph * (kind === "sport" ? 0.8 : 1));
    const px = leftW + W * 0.02;
    if (kind === "pop") photoAt(px, (H - ph) / 2, pw, ph, { cornerRadius: r(Math.min(pw, ph) / 2) });
    else photoAt(px, (H - ph) / 2, pw, ph, { cornerRadius: r(40 * u) });
    const rx = px + pw + W * 0.03;
    const rw = W - rx - pad;
    offerSticker(rx + rw * 0.5, H * 0.32, Math.min(rw * 0.75, H * 0.52));
    footer({ x: rx, y: H * 0.6, w: rw, h: H * 0.34 }, "center");
    return { background: sc.bg, layers: L };
  }

  // 세로·정사각: 위에서 아래로 (sport 는 사진이 맨 위). 짧은 크기(포스터·SNS)는 제목 아래를 "정보 | 사진" 두 칸으로
  const square = H / W < 1.2;
  const tall = H / W >= 2;
  const pad = W * 0.07;
  const cw = W - pad * 2;
  let y = H * 0.035;

  if (kind === "sport") {
    // 위 사진 + 아래로 물결 경계 + 불꽃 스티커
    const ph = H * (tall ? 0.42 : 0.3);
    photoAt(0, 0, W, ph, { locked: false });
    L.push(path("wave", "scallop", -W * 0.02, ph - 90 * u, W * 1.04, sc.bg, 0, 140 * u));
    L.push({ id: "brand-band", kind: "rect", x: 0, y: 0, width: W, height: r(84 * u), fill: sc.bg });
    if (c.name) L.push(text("brand", c.name, 0, 20 * u, W, 42 * u, titleFont, sc.ink, "center"));
    L.push(path("flame-l", "flame", pad * 0.3, ph * 0.35, 120 * u, sc.bg, -14));
    L.push(path("flame-r", "flame", W - pad * 0.3 - 110 * u, ph * 0.55, 110 * u, sc.bg, 12));
    y = ph + 40 * u;
  } else {
    // 맨 위 가게 이름 알약 (clean 은 테두리만, glow 는 기간·머리글)
    const top = kind === "glow" ? c.period || c.label : c.name || c.label;
    if (top) y += pillBox("brand", top, W / 2, y, 40 * u, kind === "pop" ? "rgba(255,255,255,0)" : "rgba(255,255,255,0)", kind === "glow" ? "rgba(255,255,255,0.4)" : sc.ink, sc.ink, bodyFont, kind === "clean" ? pad : null) + 40 * u;
  }

  // 큰 제목
  const titleH = H * (kind === "sport" ? (tall ? 0.2 : 0.14) : square ? 0.24 : 0.22);
  const align: Align = kind === "clean" ? "left" : "center";
  const usedT = headline({ x: pad, y, w: cw, h: titleH }, align);
  if (kind === "clean") L.push(path("asterisk", "asterisk", W - pad - 90 * u, y - 10 * u, 90 * u, sc.accent));
  if (kind === "pop") L.push(path("spark", "sparkle", pad * 0.4, y - 20 * u, 70 * u, sc.accent));
  y += usedT + 36 * u;

  // sport: 혜택을 말랑한 글자로 크게
  if (kind === "sport" && c.offer) {
    const fs = Math.min(fitFont(c.offer, cw, 150 * u), H * (tall ? 0.06 : 0.055));
    L.push(text("offer", c.offer, pad, y, cw, fs, "bubble", sc.accent, "center"));
    L.push(path("spark-l", "sparkle", pad * 0.3, y - 30 * u, 60 * u, sc.accent));
    y += fs * 1.2 + 24 * u;
  }

  // 사진 (sport 는 이미 위에 있음)
  const footerH = H * (square ? 0.16 : 0.11);
  const rest = H - y - footerH - H * 0.03;
  let infoBox: Box = { x: pad, y, w: cw, h: rest };
  if (kind !== "sport" && tall) {
    // 사진이 남는 높이의 절반 넘게 차지해 빈 곳이 생기지 않게
    const vh = Math.min(rest * 0.58, W * (kind === "glow" ? 1 : 0.86));
    if (kind === "pop") {
      const d = Math.min(vh, W * 0.74);
      photoAt(W / 2 - d / 2 - W * 0.06, y, d, d, { cornerRadius: r(d / 2), stroke: sc.ink, strokeWidth: r(10 * u) });
      offerSticker(W - pad - W * 0.17, y + d * 0.78, W * 0.36);
      y += d + 40 * u;
    } else if (kind === "glow") {
      photoAt(0, y, W, vh);
      L.push({ id: "fade-t", kind: "rect", x: 0, y: r(y), width: W, height: r(vh * 0.35), fill: { from: sc.bg, to: "rgba(0,0,0,0)", dir: "vertical" } });
      L.push({ id: "fade-b", kind: "rect", x: 0, y: r(y + vh * 0.65), width: W, height: r(vh * 0.35 + 2), fill: { from: "rgba(0,0,0,0)", to: sc.bg2 ?? sc.bg, dir: "vertical" } });
      y += vh + 20 * u;
    } else {
      photoAt(pad, y, cw, vh, { cornerRadius: r(36 * u) });
      offerSticker(pad + cw - W * 0.12, y + vh * 0.12, W * 0.3);
      y += vh + 40 * u;
    }
    infoBox = { x: pad, y, w: cw, h: H - y - footerH - H * 0.02 };
  } else if (kind !== "sport") {
    // 짧은 크기: 오른쪽 사진 칸 + 왼쪽 정보 칸
    const pw = cw * 0.44;
    const px = pad + cw - pw;
    if (kind === "pop") {
      // 원은 칸 아래쪽에 붙이고, 위 빈 곳에 별 터짐이 걸치게 (제목과 겹치지 않게)
      const d = Math.min(pw, rest * 0.88);
      const top = y + rest - d;
      photoAt(px + (pw - d) / 2, top, d, d, { cornerRadius: r(d / 2), stroke: sc.ink, strokeWidth: r(8 * u) });
      offerSticker(px + pw * 0.16, top + d * 0.1, Math.min(W * 0.24, d * 0.56));
    } else {
      photoAt(px, y, pw, rest, { cornerRadius: r(30 * u) });
      if (kind === "clean") offerSticker(px + pw * 0.72, y + rest * 0.1, Math.min(W * 0.22, pw * 0.5));
    }
    infoBox = { x: pad, y, w: cw - pw - cw * 0.04, h: rest };
  } else {
    infoBox = { x: pad, y, w: cw, h: H - y - footerH - H * 0.02 };
  }

  // 정보 (glow 는 유리 카드)
  if (kind === "glow") {
    const items = [...(c.points ?? []), ...(c.menus ?? []).map((m) => `${m.name}  ${shortWon(m.price)}`)].slice(0, 4);
    if (c.offer) items.unshift(c.offer);
    const n = Math.max(1, items.length);
    const gap = Math.min(22 * u, infoBox.h * 0.03);
    const ch = Math.min(190 * u, (infoBox.h - gap * (n - 1)) / n);
    const top = infoBox.y + Math.max(0, (infoBox.h - (ch * n + gap * (n - 1))) / 2);
    const icon = Math.min(52 * u, ch * 0.5);
    items.forEach((t, i) => {
      const cy = top + i * (ch + gap);
      L.push({ id: `card-${i}`, kind: "rect", x: r(infoBox.x), y: r(cy), width: r(infoBox.w), height: r(ch), fill: "rgba(255,255,255,0.06)", stroke: "rgba(255,255,255,0.18)", strokeWidth: Math.max(2, r(2 * u)), cornerRadius: r(Math.min(24 * u, ch / 3)) });
      L.push(path(`card-icon-${i}`, "sparkle", infoBox.x + ch * 0.25, cy + ch / 2 - icon / 2, icon, sc.accent));
      const fs = Math.min(ch * 0.38, fitFont(t, infoBox.w - ch * 0.25 - icon - 50 * u, 50 * u));
      L.push(text(`card-${i}-t`, t, infoBox.x + ch * 0.25 + icon + 24 * u, cy + (ch - fs * 1.15) / 2, infoBox.w - ch * 0.25 - icon - 40 * u, fs, "sans", sc.ink, "left", "700"));
    });
    // 아래 띠: 강조색 그라데이션
    L.push({ id: "footband", kind: "rect", x: 0, y: r(H - footerH - H * 0.01), width: W, height: r(footerH + H * 0.01), fill: { from: "rgba(0,0,0,0)", to: sc.accent, dir: "vertical" }, opacity: 0.55 });
  } else {
    infoVisual(infoBox, infoBox.w === cw && kind !== "clean" ? "center" : "left");
  }

  footer({ x: pad, y: H - footerH - H * 0.02, w: cw, h: footerH }, kind === "clean" ? "left" : "center");
  return { background: sc.bg, layers: L };
}
