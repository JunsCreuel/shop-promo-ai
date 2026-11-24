import type { SetItem } from "../auto-banner/compose";
import { R, T, fit, measure, type Ctx } from "../auto-banner/draw";
import type { BannerSize, Layer } from "../banner-editor/templates";
import type { CodeLookCompose, CodeLookInput, CodePalette } from "./types";

/**
 * 글 중심 안내판 (리서치 새 기법 카드 — 실제 가게의 휴무 공지·포인트 혜택표·예약 안내).
 * 사진 없이 글의 크기 차이 + 둥근 막대만으로 그린다.
 *   위: 가게 이름(작게, 그림 전체에서 한 번) · 머리글 · 큰 제목(두 줄까지) · 짧은 선
 *   가운데: 정보 막대 0~5개 (왼쪽 조건 · 오른쪽 혜택, 혜택만 강조색)
 *   아래: 기간 알약 하나 · 전화·주소 (자리가 있을 때만)
 * 좌표는 짧은 변 1080 단위. 가로(16:9)는 왼쪽 제목 · 오른쪽 막대.
 * 글 색은 둘만 (글색 ink + 혜택 값 accent). 아이콘·사진·지어낸 글 없음.
 */

const BASE = 1080;
const MAX_BARS = 5;
/** 줄이기 하한 (% 단위, 이보다 작게 줄여야 하면 연락처 → 막대 순으로 뺀다) */
const S_MIN = 80;
const SAFE = 0.95;
const LH = 1.2;
const SL = 1.3;
const CL = 1.35;
const DIV = BASE * 0.12;
const CHIP_MIN = BASE * 0.3;

export type NoticeBar = { left: string; right: string };

// ───────────────────────── 막대 글 ─────────────────────────

const SEPS = [" · ", " - ", " → ", ":"];

/** 줄 하나를 왼쪽(조건)·오른쪽(혜택)으로. 가장 앞에 나오는 구분 기호에서 한 번만 나눈다 (10:00 같은 시간의 쌍점은 안 나눔) */
export function splitLine(line: string): NoticeBar {
  const t = line.trim();
  let at = -1;
  let len = 0;
  for (const sep of SEPS) {
    let i = t.indexOf(sep);
    if (sep === ":") while (i >= 0 && /\d/.test(t[i - 1] ?? "") && /\d/.test(t[i + 1] ?? "")) i = t.indexOf(sep, i + 1);
    if (i >= 0 && (at < 0 || i < at)) {
      at = i;
      len = sep.length;
    }
  }
  if (at < 0) return { left: t, right: "" };
  const left = t.slice(0, at).trim();
  const right = t.slice(at + len).trim();
  return left && right ? { left, right } : { left: t, right: "" };
}

/** 막대 후보 (최대 5개): 먼저 메뉴(이름 | 가격, 정가는 안 씀), 다음 적은 줄. 똑같은 막대는 한 번만 */
export function noticeBars(p: CodeLookInput): NoticeBar[] {
  const out: NoticeBar[] = [];
  const seen = new Set<string>();
  const add = (b: NoticeBar) => {
    const key = `${b.left}\n${b.right}`;
    if ((!b.left && !b.right) || seen.has(key)) return;
    seen.add(key);
    out.push(b);
  };
  for (const it of p.items) add({ left: it.name.trim(), right: it.price.trim() });
  for (const l of p.lines) if (l.trim()) add(splitLine(l));
  return out.slice(0, MAX_BARS);
}

// ───────────────────────── 맞추기 ─────────────────────────

/**
 * 크기 배율 s 와 막대 수 n 고르기. 큰 쪽부터: 막대 n개 + 연락처 → 막대 n개만 → 막대 n-1개 + 연락처 …
 * 배율은 1 에서 0.8 까지 줄여 본다. 그래도 안 되면 막대·연락처 없이 더 줄인다. 같은 입력이면 늘 같은 답.
 */
export function chooseFit(need: (s: number, n: number, contact: boolean) => number, avail: number, nMax: number, hasContact: boolean): { s: number; n: number; contact: boolean } {
  for (let n = nMax; n >= 0; n--)
    for (const contact of hasContact ? [true, false] : [false])
      for (let i = 100; i >= S_MIN; i -= 2) if (need(i / 100, n, contact) <= avail) return { s: i / 100, n, contact };
  for (let i = S_MIN - 2; i >= 30; i -= 2) if (need(i / 100, 0, false) <= avail) return { s: i / 100, n: 0, contact: false };
  return { s: 0.3, n: 0, contact: false };
}

// ───────────────────────── 블록 (재기와 그리기를 한 곳에서) ─────────────────────────

type Kind = "shop" | "label" | "headline" | "divider" | "bar" | "chip" | "contact";
type Block = { kind: Kind; h: number; draw: (y: number) => void };
type Col = { x: number; w: number; align: "left" | "center" };
type Q = { shop: string; showShop: boolean; label: string; headline: string[]; period: string; phone: string; address: string; pal: CodePalette };

/** 블록 사이 간격 (배율 s 를 곱하기 전) */
function gapOf(a: Kind, b: Kind): number {
  if (a === "bar" && b === "bar") return 24;
  if (a === "shop" && b === "label") return 12;
  if (b === "headline") return 28;
  if (a === "headline" && b === "divider") return 34;
  if (a === "chip" && b === "contact") return 18;
  if (b === "contact") return 36;
  return 44;
}

function heightOf(blocks: Block[], s: number): number {
  return blocks.reduce((sum, b, i) => sum + b.h + (i ? gapOf(blocks[i - 1].kind, b.kind) * s : 0), 0);
}

/** 상자 폭보다 조금 작게 맞춘다 (크기 반올림으로 글이 넘쳐 줄이 바뀌지 않게) */
function fitBox(t: string, size: number, boxW: number, weight: string, ls = 0): number {
  return fit(t, size, boxW * SAFE, "gothic", weight, ls);
}

function headlineLines(raw: string): string[] {
  const ls = raw.split("\n").map((t) => t.trim()).filter(Boolean);
  return ls.length <= 2 ? ls : [ls[0], ls.slice(1).join(" ")];
}

/** 한 줄 제목이 너무 줄어들면 가운데에 가까운 띄어쓰기에서 두 줄로 */
function fitHeadline(lines: string[], size: number, w: number): { lines: string[]; f: number } {
  const sizeOf = (ls: string[]) => Math.min(...ls.map((l) => fitBox(l, size, w, "800")));
  const f = sizeOf(lines);
  if (lines.length === 1 && f < size * 0.8) {
    const t = lines[0];
    let best = -1;
    for (let i = 1; i < t.length - 1; i++) if (t[i] === " " && (best < 0 || Math.abs(i - t.length / 2) < Math.abs(best - t.length / 2))) best = i;
    if (best > 0) {
      const two = [t.slice(0, best).trim(), t.slice(best + 1).trim()];
      const f2 = sizeOf(two);
      if (f2 > f) return { lines: two, f: f2 };
    }
  }
  return { lines, f };
}

function headBlocks(c: Ctx, q: Q, col: Col, s: number, hs: number, divider: boolean): Block[] {
  const { x, w, align } = col;
  const ink = q.pal.ink;
  const out: Block[] = [];
  if (q.showShop) {
    const ls = 2 * s;
    const f = fitBox(q.shop, 26 * s, w, "700", ls);
    out.push({ kind: "shop", h: f * SL, draw: (y) => T(c, q.shop, x, y, f, ink, { w, align, fontWeight: "700", lineHeight: SL, letterSpacing: ls }) });
  }
  if (q.label) {
    const f = fitBox(q.label, 30 * s, w, "600");
    out.push({ kind: "label", h: f * SL, draw: (y) => T(c, q.label, x, y, f, ink, { w, align, fontWeight: "600", lineHeight: SL }) });
  }
  if (q.headline.length) {
    const { lines, f } = fitHeadline(q.headline, hs * s, w);
    const text = lines.join("\n");
    out.push({ kind: "headline", h: lines.length * f * LH, draw: (y) => T(c, text, x, y, f, ink, { w, align, fontWeight: "800", lineHeight: LH }) });
    if (divider) out.push({ kind: "divider", h: 2, draw: (y) => R(c, align === "center" ? x + (w - DIV) / 2 : x, y, DIV, 2, q.pal.sub, { id: "divider" }) });
  }
  return out;
}

/** 막대 글 크기: 왼쪽·오른쪽이 한 줄씩 막대 안에 들어갈 때까지 같이 줄인다 */
function barFit(b: NoticeBar, size: number, inner: number, sep: number): { f: number; rw: number } {
  const lw = (f: number) => (b.left ? measure(b.left, f, "gothic", "600") * 1.03 + f * 0.4 : 0);
  const rw = (f: number) => (b.right ? measure(b.right, f, "gothic", "800") * 1.03 + f * 0.4 : 0);
  let f = Math.floor(size);
  while (f > 8 && lw(f) + rw(f) + (b.left && b.right ? sep : 0) > inner) f -= 1;
  return { f, rw: rw(f) };
}

function barBlocks(c: Ctx, pal: CodePalette, bars: NoticeBar[], x: number, w: number, s: number): Block[] {
  const h = 96 * s;
  // 판이 바탕과 같은 색이면 가는 테두리로 막대를 보이게
  const edge = pal.panel.toLowerCase() === pal.bg.toLowerCase() ? { stroke: pal.sub, strokeWidth: 1.5 } : {};
  return bars.map((b, i) => ({
    kind: "bar" as const,
    h,
    draw: (y: number) => {
      const g = `bar-${i}`;
      R(c, x, y, w, h, pal.panel, { id: g, group: g, cornerRadius: h / 2, ...edge });
      const pad = h * 0.46;
      const inner = w - pad * 2;
      const sep = 24 * s;
      const { f, rw } = barFit(b, 31 * s, inner, sep);
      const ty = y + (h - f * LH) / 2;
      if (b.left) T(c, b.left, x + pad, ty, f, pal.ink, { w: inner - (b.right ? rw + sep : 0), align: "left", fontWeight: "600", lineHeight: LH, group: g });
      if (b.right) T(c, b.right, x + w - pad - rw, ty, f, pal.accent, { w: rw, align: "right", fontWeight: "800", lineHeight: LH, group: g });
    },
  }));
}

/** 기간 알약 (가는 테두리) + 전화·주소 */
function tailBlocks(c: Ctx, q: Q, col: Col, s: number, contact: boolean, big: boolean, chipMax: number): Block[] {
  const out: Block[] = [];
  if (q.period) {
    const sc = big ? 1.15 : 1;
    const h = 72 * s * sc;
    const fs = 30 * s * sc;
    const pad = 34 * s * sc;
    const w = Math.min(chipMax, Math.max(CHIP_MIN, measure(q.period, fs, "gothic", "700") * 1.03 + fs * 0.4 + pad * 2));
    const f = fitBox(q.period, fs, w - pad * 2, "700");
    out.push({
      kind: "chip",
      h,
      draw: (y) => {
        const x = col.align === "center" ? col.x + (col.w - w) / 2 : col.x;
        R(c, x, y, w, h, "rgba(0,0,0,0)", { id: "chip", group: "chip", cornerRadius: h / 2, stroke: q.pal.ink, strokeWidth: 2 });
        T(c, q.period, x + pad, y + (h - f * LH) / 2, f, q.pal.ink, { w: w - pad * 2, align: "center", fontWeight: "700", lineHeight: LH, group: "chip" });
      },
    });
  }
  const parts = [q.phone, q.address].filter(Boolean);
  if (contact && parts.length) {
    const fs = 22 * s;
    let lines = [parts.join("  ·  ")];
    let f = fitBox(lines[0], fs, col.w, "500");
    if (parts.length === 2 && f < fs * 0.85) {
      lines = parts;
      f = Math.min(...parts.map((t) => fitBox(t, fs, col.w, "500")));
    }
    const text = lines.join("\n");
    out.push({ kind: "contact", h: lines.length * f * CL, draw: (y) => T(c, text, col.x, y, f, q.pal.ink, { w: col.w, align: col.align, fontWeight: "500", lineHeight: CL, opacity: 0.72 }) });
  }
  return out;
}

// ───────────────────────── 배치 ─────────────────────────

type Frame = { k: number; W: number; H: number; top: number; bottom: number; wide: boolean };

function frameOf(size: BannerSize): Frame {
  const k = Math.min(size.width, size.height) / BASE;
  const W = size.width / k;
  const H = size.height / k;
  const r = H / W;
  // 9:16 은 휴대폰 위아래 버튼 자리를 넉넉히 비운다
  if (r > 1.6) return { k, W, H, top: H * 0.13, bottom: H * 0.15, wide: false };
  if (r >= 1.15) return { k, W, H, top: H * 0.1, bottom: H * 0.08, wide: false };
  if (r >= 0.85) return { k, W, H, top: H * 0.08, bottom: H * 0.08, wide: false };
  return { k, W, H, top: H * 0.11, bottom: H * 0.11, wide: true };
}

/** 세로·정사각 = 가운데 한 단 / 가로 + 막대 있음 = 왼쪽 제목 · 오른쪽 막대 (단마다 위아래 가운데) */
function columns(c: Ctx, q: Q, fr: Frame, bars: NoticeBar[], s: number, contact: boolean): Block[][] {
  const { W } = fr;
  const hs = bars.length <= 2 ? 80 : 76;
  if (fr.wide && bars.length) {
    const left: Col = { x: W * 0.07, w: W * 0.39, align: "left" };
    return [[...headBlocks(c, q, left, s, hs, true), ...tailBlocks(c, q, left, s, contact, false, left.w)], barBlocks(c, q.pal, bars, W * 0.52, W * 0.41, s)];
  }
  const colW = fr.wide ? W * 0.62 : W * 0.84;
  const col: Col = { x: (W - colW) / 2, w: colW, align: "center" };
  const barW = W * 0.76;
  const below = bars.length > 0 || Boolean(q.period) || (contact && Boolean(q.phone || q.address));
  return [[...headBlocks(c, q, col, s, hs, below), ...barBlocks(c, q.pal, bars, (W - barW) / 2, barW, s), ...tailBlocks(c, q, col, s, contact, bars.length === 0, Math.min(colW, barW))]];
}

function cleanInput(p: CodeLookInput): Q {
  const shop = p.shop.trim();
  const headline = headlineLines(p.headline);
  const flat = headline.join(" ");
  const label = p.label.trim();
  // 가게 이름은 그림 전체에서 한 번: 제목·머리글에 이미 있으면 머리줄은 안 그린다
  const showShop = Boolean(shop) && !flat.includes(shop) && !label.includes(shop);
  return { shop, showShop, label: label === flat ? "" : label, headline, period: p.period.trim(), phone: p.phone.trim(), address: p.address.trim(), pal: p.palette };
}

export const composeNotice: CodeLookCompose = (p, size): SetItem => {
  const fr = frameOf(size);
  const c: Ctx = { k: fr.k, L: [], n: 0 };
  const q = cleanInput(p);
  const all = noticeBars(p);
  const avail = fr.H - fr.top - fr.bottom;
  const need = (s: number, n: number, ct: boolean) => Math.max(...columns(c, q, fr, all.slice(0, n), s, ct).map((b) => heightOf(b, s)));
  const pick = chooseFit(need, avail, all.length, Boolean(q.phone || q.address));
  for (const blocks of columns(c, q, fr, all.slice(0, pick.n), pick.s, pick.contact)) {
    let y = fr.top + Math.max(0, (avail - heightOf(blocks, pick.s)) / 2);
    blocks.forEach((b, i) => {
      if (i) y += gapOf(blocks[i - 1].kind, b.kind) * pick.s;
      b.draw(y);
      y += b.h;
    });
  }
  const bg: Layer = { id: "bg", kind: "rect", x: 0, y: 0, width: size.width, height: size.height, fill: q.pal.bg, locked: true, stretch: true };
  return { size, background: q.pal.bg, layers: [bg, ...c.L] };
};
