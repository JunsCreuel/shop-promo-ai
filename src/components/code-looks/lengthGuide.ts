import type { SetItem } from "../auto-banner/compose";
import { E, R, T, measure, rgba, type Ctx } from "../auto-banner/draw";
import type { Layer, ShapeLayer } from "../banner-editor/templates";
import type { CodeItem, CodeLookCompose, CodePalette } from "./types";

/**
 * 기장 안내 가격표 (헤어, 밤샘 리서치 코드 템플릿 — 실제 미용실 가격표의 짜임만).
 * 종이 바탕 위: 위 = 가게 이름(자간 넓게, 한 번) · 머리글 · 제목 · 기간
 *              가운데 = 시술 이름 ······ 가격 (5개부터 두 단, 4개까지 한 단)
 *              아래 = 기장별 추가 요금 띠 (머리 길이가 점점 긴 사람 윤곽 선 그림, 얼굴 없음) · 알림 줄 · 연락처
 * 가로(16:9)는 왼쪽 2/3 = 표, 오른쪽 1/3 = 기장 안내 세로 칸.
 * 글은 적은 그대로만 (분류 제목 "커트·펌" 같은 말을 지어내지 않음). 색은 먹색 글 + 강조색 한 가지(표 위 줄 · 추가 요금)만.
 * 좌표는 짧은 변 1080 단위 (k = 실제 ÷ 기준).
 */

const BASE = 1080;
const LH = 1.2;
/** 표 한 줄 높이 = 글자 × 2.1 */
const ROW = 2.1;
const FS_MAX = 36;
const FS_MIN = 22;
/** 표는 12줄까지 (넘치면 뒤에서부터 뺀다) */
const MAX_ROWS = 12;
export const MAX_LENGTHS = 4;
const SEP = "  ·  ";

type Wt = "500" | "600" | "700";
type Box = { x: number; y: number; w: number; h: number };
export type LengthEntry = { label: string; extra: string };

/**
 * 기장 추가 요금 칸 읽기: 줄마다 "어깨 아래 +10,000" · "가슴 아래 : +20,000원" → { label, extra }.
 * 숫자가 든 마지막 낱말부터가 요금, 그 앞이 기장 이름. 숫자가 없으면 줄 전체가 이름. 빈 줄은 건너뛰고 4줄까지.
 */
export function parseLengths(raw: string): LengthEntry[] {
  const out: LengthEntry[] = [];
  for (const line of (raw ?? "").split(/\r?\n/)) {
    // "아래:+10,000" 처럼 붙여 쓴 쌍점도 띄운다 (숫자 사이 "10:00" 은 그대로)
    const clean = line
      .replace(/(\D)[:：]/g, "$1 : ")
      .replace(/^\s*[-•·*]\s+/, "")
      .trim();
    if (!clean) continue;
    const words = clean.split(/\s+/);
    let i = words.length - 1;
    while (i >= 0 && !/\d/.test(words[i])) i--;
    const label = (i < 0 ? words : words.slice(0, i))
      .join(" ")
      .replace(/[\s:：\-–—·=→]+$/, "")
      .trim();
    const extra = i < 0 ? "" : words.slice(i).join(" ");
    if (!label && !extra) continue;
    out.push({ label, extra });
    if (out.length >= MAX_LENGTHS) break;
  }
  return out;
}

function soft(color: string, a: number): string {
  return /^#[0-9a-f]{6}$/i.test(color) ? rgba(color, a) : color;
}

/** 한 줄이 maxW 안에 들도록 글자 크기를 줄인다 (자간도 글자 크기에 비례) */
function fitW(text: string, size: number, maxW: number, weight: Wt, lsr = 0): number {
  const w = measure(text, size, "gothic", weight, false, size * lsr);
  return w > maxW && maxW > 0 ? Math.floor(((size * maxW) / w) * 10) / 10 : size;
}

/** 가운데 맞춤 글 (줄바꿈 \n 있으면 여러 줄). 그린 높이를 돌려준다 */
function center(c: Ctx, text: string, cx: number, y: number, size: number, fill: string, maxW: number, weight: Wt, o: { ls?: number; lh?: number } = {}): number {
  const lines = text.split("\n");
  const lsr = o.ls ?? 0;
  const lh = o.lh ?? LH;
  const s = Math.min(...lines.map((l) => fitW(l, size, maxW * 0.94, weight, lsr)));
  T(c, text, cx - maxW / 2, y, s, fill, { w: maxW, align: "center", fontWeight: weight, lineHeight: lh, letterSpacing: lsr ? s * lsr : undefined });
  return s * lh * lines.length;
}

/** 짧은 글 여럿을 " · " 로 이어 한 줄에, 넘치면 다음 줄로 (최대 maxRows 줄, 남는 것은 뺀다) */
function pack(parts: string[], size: number, maxW: number, weight: Wt, maxRows: number): string[] {
  const rows: string[] = [];
  for (const part of parts) {
    const last = rows[rows.length - 1];
    if (last !== undefined && measure(`${last}${SEP}${part}`, size, "gothic", weight) <= maxW) rows[rows.length - 1] = `${last}${SEP}${part}`;
    else rows.push(part);
  }
  return rows.slice(0, maxRows);
}

/** 가로·세로가 다른 타원 (E 는 원만 그려서) */
function oval(c: Ctx, id: string, cx: number, cy: number, rx: number, ry: number, fill: string, o: Partial<ShapeLayer>) {
  const k = c.k;
  c.L.push({ id, kind: "ellipse", x: Math.round((cx - rx) * k), y: Math.round((cy - ry) * k), width: Math.round(2 * rx * k), height: Math.round(2 * ry * k), fill, ...o, strokeWidth: o.strokeWidth ? o.strokeWidth * k : undefined });
}

/**
 * 사람 윤곽 선 그림 (높이 fh, 폭 0.68fh). reach 0 → 1 = 머리 끝이 어깨 → 쇄골 → 가슴 → 허리.
 * 몸 → 머리카락 → 목 틈 → 얼굴 순으로 바탕색을 채워 뒤 선을 가린다 (선만 보임). 눈·코·입은 그리지 않는다.
 */
function figure(c: Ctx, pal: CodePalette, i: number, cx: number, top: number, fh: number, reach: number) {
  const sw = Math.max(1.6, fh * 0.022);
  const st: Partial<ShapeLayer> = { stroke: pal.sub, strokeWidth: sw, locked: true };
  const end = top + (0.56 + (0.93 - 0.56) * reach) * fh;
  const headY = top + 0.27 * fh;
  // 어깨·몸
  R(c, cx - 0.34 * fh, top + 0.52 * fh, 0.68 * fh, 0.48 * fh, pal.bg, { ...st, cornerRadius: [0.2 * fh, 0.2 * fh, 0, 0] });
  // 머리카락 바깥선 (어깨 위로 내려옴)
  R(c, cx - 0.23 * fh, top + 0.03 * fh, 0.46 * fh, end - top - 0.03 * fh, pal.bg, { ...st, cornerRadius: [0.23 * fh, 0.23 * fh, 0.07 * fh, 0.07 * fh] });
  // 가운데 목 틈: 머리카락을 양쪽 두 갈래로 (틈 = 바탕색, 안쪽 두 선)
  const g = 0.075 * fh;
  R(c, cx - g, headY, 2 * g, end - headY + sw, pal.bg, { locked: true });
  R(c, cx - g - sw / 2, headY, sw, end - headY + sw / 2, pal.sub, { locked: true });
  R(c, cx + g - sw / 2, headY, sw, end - headY + sw / 2, pal.sub, { locked: true });
  // 얼굴 윤곽
  oval(c, `len-head-${i}`, cx, headY, 0.145 * fh, 0.175 * fh, pal.bg, st);
}

/** 기장 칸 하나: 위 그림 → 기장 이름 → 추가 요금, 칸 안 위아래 가운데 */
function lengthCell(c: Ctx, pal: CodePalette, e: LengthEntry, i: number, cell: Box, reach: number, maxFh: number) {
  const base = Math.min(26, cell.w * 0.12);
  const labS = e.label ? fitW(e.label, base, cell.w * 0.86, "600") : 0;
  const exS = e.extra ? fitW(e.extra, base, cell.w * 0.86, "700") : 0;
  const textH = (labS ? labS * LH : 0) + (exS ? exS * LH : 0) + (labS && exS ? 4 : 0);
  const gap = 12;
  let fh = Math.min(cell.h - textH - gap - 8, (cell.w * 0.8) / 0.68, maxFh);
  if (fh < 36) fh = 0;
  const blockH = fh + (fh && textH ? gap : 0) + textH;
  let y = cell.y + Math.max(0, (cell.h - blockH) / 2);
  const cx = cell.x + cell.w / 2;
  if (fh) {
    figure(c, pal, i, cx, y, fh, reach);
    y += fh + (textH ? gap : 0);
  }
  const tw = cell.w * 0.9;
  if (labS) {
    T(c, e.label, cx - tw / 2, y, labS, pal.ink, { w: tw, align: "center", fontWeight: "600", lineHeight: LH });
    y += labS * LH + 4;
  }
  if (exS) T(c, e.extra, cx - tw / 2, y, exS, pal.accent, { w: tw, align: "center", fontWeight: "700", lineHeight: LH });
}

/** 기장 안내: 칸을 cols 열로 나눠 왼쪽 위부터 차례로 (뒤로 갈수록 머리가 길다) */
function lengthBand(c: Ctx, pal: CodePalette, entries: LengthEntry[], box: Box, cols: number, maxFh: number) {
  const n = entries.length;
  const rows = Math.ceil(n / cols);
  const cw = box.w / cols;
  const ch = box.h / rows;
  entries.forEach((e, i) => {
    const cell = { x: box.x + (i % cols) * cw, y: box.y + Math.floor(i / cols) * ch, w: cw, h: ch };
    lengthCell(c, pal, e, i, cell, n === 1 ? 0 : i / (n - 1), maxFh);
  });
}

/** 이름 끝과 가격 앞 사이 점선 (오른쪽부터 같은 간격) */
function leader(c: Ctx, x0: number, x1: number, y: number, fs: number, color: string) {
  const sp = Math.max(fs * 0.55, 14);
  if (x1 - x0 < sp * 0.5) return;
  const n = Math.floor((x1 - x0) / sp) + 1;
  const r = Math.max(1.2, fs * 0.045);
  for (let i = 0; i < n; i++) E(c, x1 - i * sp, y, r, color, { locked: true });
}

/** 표 한 줄: 이름(왼쪽) ······ (정가 가운데 줄) 가격(오른쪽) */
function priceRow(c: Ctx, pal: CodePalette, it: Required<CodeItem>, x: number, y: number, w: number, fs: number) {
  const rowH = fs * ROW;
  const top = (s: number) => y + (rowH - s * LH) / 2;
  let right = x + w;
  if (it.price) {
    const s = fitW(it.price, fs, w * 0.46, "600");
    const pw = measure(it.price, s, "gothic", "600") + s * 0.2;
    T(c, it.price, right - pw, top(fs), s, pal.ink, { w: pw, align: "right", fontWeight: "600", lineHeight: LH });
    right -= pw;
  }
  if (it.was) {
    const s = fitW(it.was, fs * 0.74, w * 0.2, "500");
    const ww = measure(it.was, s, "gothic", "500") + s * 0.2;
    const wx = right - fs * 0.3 - ww;
    // 글자 아래선을 가격과 맞춘다
    T(c, it.was, wx, top(fs) + (fs - s), s, pal.sub, { w: ww, fontWeight: "500", lineHeight: LH, decoration: "line-through" });
    right = wx;
  }
  if (!it.name) return;
  const tail = it.price || it.was ? fs * 0.9 : 0;
  const avail = right - tail - x;
  const s = fitW(it.name, fs, avail - fs * 0.25, "500");
  const nameW = measure(it.name, s, "gothic", "500");
  T(c, it.name, x, top(s), s, pal.ink, { w: Math.min(avail, nameW + s * 0.25), fontWeight: "500", lineHeight: LH });
  if (tail) leader(c, x + nameW + fs * 0.4, right - fs * 0.4, y + rowH / 2 + fs * 0.3, fs, soft(pal.sub, 0.75));
}

export const composeLengthGuide: CodeLookCompose = (p, size): SetItem => {
  const k = Math.min(size.width, size.height) / BASE;
  const W = size.width / k;
  const H = size.height / k;
  const c: Ctx = { k, L: [], n: 0 };
  const pal = p.palette;
  const lengths = parseLengths(p.extras?.lengths ?? "");
  const wide = W / H >= 1.3;
  // 가로: 기장 안내를 오른쪽 1/3 세로 칸으로, 나머지(제목·표·알림)는 왼쪽 2/3
  const side = wide && lengths.length > 0;
  const mw = side ? W * (2 / 3) : W;
  const mcx = mw / 2;
  const top = H * 0.07;
  const bottom = H * 0.95;

  // 1) 위: 가게 이름(자간 넓게) → 머리글 → 제목 → 기간
  const shop = p.shop.trim();
  const label = p.label.trim();
  const headline = p.headline
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join("\n");
  const period = p.period.trim();
  let y = top;
  // 제목·머리글에 가게 이름이 이미 있으면 위 줄은 생략 (가게 이름은 한 번만)
  if (shop && !headline.includes(shop) && !label.includes(shop)) y += center(c, shop, mcx, y, 26, pal.ink, mw * 0.8, "600", { ls: 0.32 }) + 30;
  if (label) y += center(c, label, mcx, y, 25, pal.sub, mw * 0.8, "500", { ls: 0.06 }) + 10;
  if (headline) y += center(c, headline, mcx, y, Math.min(64, H * 0.052), pal.ink, mw * 0.88, "700", { lh: 1.18 }) + 12;
  if (period) y += center(c, period, mcx, y, 24, pal.sub, mw * 0.8, "500") + 6;
  const headerBottom = y;

  // 2) 아래: 연락처(맨 아래) → 그 위 알림 줄 — 아래에서 위로 쌓는다
  const CONTACT = 22;
  const NOTE = 23;
  const contactRows = pack([p.phone, p.address].map((s) => s.trim()).filter(Boolean), CONTACT, mw * 0.85, "500", 2);
  const noteRows = pack(p.lines.map((s) => s.trim()).filter(Boolean), NOTE, mw * 0.85, "500", 3);
  let fy = bottom;
  for (const row of [...contactRows].reverse()) {
    fy -= CONTACT * LH;
    center(c, row, mcx, fy, CONTACT, pal.sub, mw * 0.9, "500");
    fy -= 4;
  }
  if (contactRows.length && noteRows.length) fy -= 8;
  for (const row of [...noteRows].reverse()) {
    fy -= NOTE * LH;
    center(c, row, mcx, fy, NOTE, pal.sub, mw * 0.9, "500");
    fy -= 4;
  }
  let tableBottom = contactRows.length || noteRows.length ? fy - 26 : fy;

  // 3) 기장 안내 띠: 세로·정사각 = 표 아래 가로 띠 (높이 15%, 그림이 너무 작지 않게 190 이상), 가로 = 오른쪽 세로 칸
  if (lengths.length) {
    if (side) {
      R(c, mw, top, 1.5, bottom - top, soft(pal.sub, 0.45), { locked: true });
      const cols = lengths.length === 4 ? 2 : 1;
      lengthBand(c, pal, lengths, { x: mw + W * 0.025, y: top, w: W - mw - W * 0.065, h: bottom - top }, cols, Math.min(H * 0.24, 260));
    } else {
      const bandH = Math.max(H * 0.15, 190);
      const bandTop = tableBottom - bandH;
      R(c, W * 0.05, bandTop, W * 0.9, 1.5, soft(pal.sub, 0.45), { locked: true });
      lengthBand(c, pal, lengths, { x: W * 0.05, y: bandTop + 14, w: W * 0.9, h: bandH - 14 }, lengths.length, H * 0.3);
      tableBottom = bandTop - 30;
    }
  }

  // 4) 가격표: 5개부터 두 단(42% · 틈 6% · 42%), 4개까지 가운데 한 단. 자리가 모자라면 뒤 항목부터 뺀다
  const items = p.items
    .map((it) => ({ name: it.name.trim(), price: it.price.trim(), was: (it.was ?? "").trim() }))
    .filter((it) => it.name || it.price)
    .slice(0, MAX_ROWS);
  const tableTop = headerBottom + 30;
  const ruleH = 2;
  const room = tableBottom - tableTop - ruleH - 6;
  if (items.length && room >= FS_MIN * ROW) {
    const two = items.length > 4;
    const perCol = Math.floor(room / (FS_MIN * ROW));
    const keep = Math.min(items.length, perCol * (two ? 2 : 1));
    const rows = two ? Math.ceil(keep / 2) : keep;
    const fs = Math.max(FS_MIN, Math.min(two ? FS_MAX : FS_MAX + 4, room / (rows * ROW)));
    const colW = two ? Math.min(mw * 0.42, 560) : Math.min(mw * 0.64, 700);
    const gap = two ? Math.min(mw * 0.06, 80) : 0;
    const tableW = two ? colW * 2 + gap : colW;
    const tx = mcx - tableW / 2;
    const blockH = ruleH + 6 + rows * fs * ROW;
    // 남는 자리는 표 위아래로 나눈다 (위를 조금 적게)
    const by = tableTop + (tableBottom - tableTop - blockH) * 0.45;
    // 제목 아래 가는 줄 (강조색은 여기와 추가 요금에만)
    R(c, tx, by, tableW, ruleH, pal.accent, { locked: true });
    const rowsTop = by + ruleH + 6;
    items.slice(0, keep).forEach((it, i) => {
      const col = i < rows ? 0 : 1;
      const r = col ? i - rows : i;
      priceRow(c, pal, it, tx + col * (colW + gap), rowsTop + r * fs * ROW, colW, fs);
    });
  }

  const bg: Layer = { id: "bg", kind: "rect", x: 0, y: 0, width: size.width, height: size.height, fill: pal.bg, locked: true, stretch: true };
  return { size, background: pal.bg, layers: [bg, ...c.L] };
};
