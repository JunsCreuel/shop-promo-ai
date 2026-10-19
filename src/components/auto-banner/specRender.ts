import type { BannerSize, Layer } from "../banner-editor/templates";
import { E, I, R, T, TC, fit, measure, rgba, spans, type Ctx } from "./draw";
import { safeTheme, type BannerSpec, type Facts } from "./bannerSpec";

/**
 * 설계도(BannerSpec) → 편집기 레이어. 지금은 X배너(1:3) 기준.
 *
 * 1) 블록 높이를 먼저 재고(사진 높이 0으로 한 번 그려 봄), 남는 높이를 메인 사진에 준다.
 * 2) 사진이 너무 작아지면 덜 중요한 블록(부제 → 강조 상자 → 칩·체크)을 뺀다.
 * 3) 진짜로 그린다. 사진을 바탕에 까는 "full" 은 사진 위 글을 흰색으로, 아래쪽은 바탕색으로 흐려 이어 준다.
 * 좌표 단위는 기준 배너 가로 625 (세로 1875). 연락처 띠는 항상 1612 에서 시작한다.
 */

const FOOT = 1612;
const MIN_HERO: Record<BannerSpec["hero"]["kind"], number> = { full: 380, band: 380, arch: 430, circle: 400 };
const MAX_HERO = 900;
const GAP = 22;

type Th = BannerSpec["theme"];
type Run = { end: number; textEnd: number; badgeTop: number };

function lines(text: string, size: number, width: number): number {
  return text.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(measure(l, size) / width)), 0);
}

// ───────────────────────── 블록 ─────────────────────────

function header(c: Ctx, sp: BannerSpec, th: Th, y: number, onPhoto: boolean): number {
  const h = sp.header;
  if (!h.ko && !h.en) return 24;
  const color = onPhoto ? "#ffffff" : th.ink;
  const sub = onPhoto ? "rgba(255,255,255,0.85)" : th.muted;
  const top = y + 52;
  const big = !onPhoto;
  const enSize = fit(h.en, big ? 60 : 50, 525, "latin", "600", 1);
  if (h.align === "center") {
    if (h.ko) TC(c, h.ko, 312.5, top, big ? 36 : 28, color, { font: "serif" });
    if (h.en) TC(c, h.en, 312.5, top + (big ? 46 : 40), enSize, color, { font: "latin", letterSpacing: 1 });
    if (h.sub) TC(c, h.sub, 312.5, top + (big ? 128 : 108), big ? 17 : 15, sub, { letterSpacing: 4 });
  } else {
    if (h.ko) T(c, h.ko, 50, top, 36, color, { font: "serif" });
    if (h.en) T(c, h.en, 48, top + 46, enSize, color, { font: "latin", letterSpacing: 1 });
    if (h.sub) T(c, h.sub, 50, top + 128, 17, sub, { letterSpacing: 4 });
  }
  if (!onPhoto) R(c, 50, y + 226, 525, 1.5, rgba(th.ink, 0.14));
  return onPhoto ? 200 : 232;
}

function hero(c: Ctx, sp: BannerSpec, th: Th, y: number, H: number, photo: string | null): number {
  const hr = sp.hero;
  const word = hr.word.trim().toUpperCase();
  if (hr.kind === "full") {
    if (word) T(c, word, 612, y - 12, 66, "rgba(255,255,255,0)", { font: "latin", rotation: 90, hollow: true, stroke: "rgba(255,255,255,0.75)", strokeWidth: 1.2, letterSpacing: 6 });
    return H;
  }
  if (hr.kind === "band") {
    I(c, "photo", photo, 0, y, 625, H);
    R(c, 0, y + H - 140, 625, 142, { from: rgba(th.bg, 0), to: th.bg, dir: "vertical" });
    if (hr.bubble[0] || hr.bubble[1]) {
      const w = Math.max(measure(hr.bubble[0], 22), measure(hr.bubble[1], 27, "gothic", "700")) + 52;
      R(c, 35, y + 36, w, 108, "#ffffff", { cornerRadius: 24 });
      R(c, 150, y + 128, 26, 26, "#ffffff", { rotation: 45 });
      T(c, hr.bubble[0], 60, y + 58, 22, th.ink);
      T(c, hr.bubble[1], 60, y + 94, 27, th.accent, { fontWeight: "700" });
    }
    stamp(c, hr.stamp, 518, y + 68, 76, th.accent);
    return H;
  }
  if (word) TC(c, word, 312.5, y + 4, fit(word, 150, 610, "latin", "600", 4), "rgba(0,0,0,0)", { font: "latin", hollow: true, stroke: th.accent, strokeWidth: 2.2, letterSpacing: 4 });
  if (hr.kind === "arch") {
    const top = y + 56;
    const ph = H - 56;
    I(c, "photo", photo, 55, top, 375, ph, { cornerRadius: [187, 187, 0, 0] });
    stamp(c, hr.stamp, 418, top + 110, 60, th.accent);
    if (sp.info.kind === "compare") compareBars(c, sp, th, 440, top + ph - 16, 190, Math.min(220, ph - 230));
    if (sp.badge.text) {
      const w = measure(sp.badge.text, 24, "gothic", "700") + 50;
      R(c, 28, top + ph - 70, w, 58, th.accent2, { cornerRadius: 29 });
      TC(c, sp.badge.text, 28 + w / 2, top + ph - 55, 24, "#ffffff", { fontWeight: "700" });
    }
    return H;
  }
  // circle
  const d = Math.min(H - 70, 470);
  const cy = y + 56 + d / 2;
  E(c, 312.5, cy, d / 2 + 12, "rgba(0,0,0,0)", { stroke: th.accent, strokeWidth: 2 });
  I(c, "photo", photo, 312.5 - d / 2, cy - d / 2, d, d, { cornerRadius: d / 2 });
  stamp(c, hr.stamp, 312.5 + d / 2 - 10, cy - d / 2 + 40, 62, th.accent2);
  return H;
}

function stamp(c: Ctx, st: [string, string], cx: number, cy: number, r: number, fill: string) {
  if (!st[0] && !st[1]) return;
  E(c, cx, cy, r, fill);
  const small = r * 0.23;
  const big = fit(st[1], r * 0.42, r * 1.7, "gothic", "700");
  TC(c, st[0], cx, cy - r * 0.42, small, "#ffffff", { fontWeight: "600" });
  TC(c, st[1], cx, cy - r * 0.42 + small * 1.35, big, "#ffffff", { fontWeight: "700" });
}

function compareBars(c: Ctx, sp: BannerSpec, th: Th, x0: number, baseY: number, width: number, maxH: number) {
  const { a, b, label } = sp.info.compare;
  const max = Math.max(a.value, b.value) || 1;
  if (label) {
    const lw = measure(label, 15, "gothic", "700") + 30;
    R(c, x0 + width / 2 - lw / 2, baseY - maxH - 100, lw, 32, th.accent, { cornerRadius: 16 });
    TC(c, label, x0 + width / 2, baseY - maxH - 93, 15, "#ffffff", { fontWeight: "700" });
  }
  [
    { v: a, x: x0 + width * 0.18, color: th.accent },
    { v: b, x: x0 + width * 0.62, color: th.accent2 },
  ].forEach((bar) => {
    const h = Math.max(8, maxH * (bar.v.value / max));
    R(c, bar.x, baseY - h, 35, h, bar.color, { cornerRadius: [8, 8, 0, 0] });
    TC(c, `${bar.v.value}${bar.v.unit}`, bar.x + 17.5, baseY - h - 34, 24, bar.color, { fontWeight: "700" });
    TC(c, bar.v.name, bar.x + 17.5, baseY + 10, 16, th.ink, { fontWeight: "600" });
  });
}

function ribbon(c: Ctx, sp: BannerSpec, th: Th, y: number): number {
  if (!sp.ribbon.title) return 0;
  R(c, 50, y, 525, sp.ribbon.sub ? 120 : 88, th.ink, { cornerRadius: 6 });
  const t = `—  ${sp.ribbon.title}  —`;
  TC(c, t, 312.5, y + (sp.ribbon.sub ? 26 : 25), fit(t, 30, 490, "gothic", "700"), "#ffffff", { fontWeight: "700" });
  if (sp.ribbon.sub) TC(c, sp.ribbon.sub, 312.5, y + 79, 17, "rgba(255,255,255,0.8)");
  return (sp.ribbon.sub ? 120 : 88) + GAP;
}

function badge(c: Ctx, sp: BannerSpec, th: Th, y: number, onPhoto: boolean): number {
  const b = sp.badge;
  if (!b.text || sp.hero.kind === "arch") return 0;
  const size = fit(b.text, 27, 380, "gothic", "700");
  const tw = measure(b.text, size, "gothic", "700");
  const tagW = b.tag ? measure(b.tag, 17, "gothic", "700") + 26 : 0;
  const w = 26 + tw + (b.tag ? 14 + tagW : 0) + 22;
  const x = sp.headline.align === "center" ? 312.5 - w / 2 : 50;
  const solid = !onPhoto && contrastLight(th.bg);
  const fill = solid ? th.accent : "#ffffff";
  const ink = solid ? "#ffffff" : th.accent;
  R(c, x, y, w, 66, fill, { cornerRadius: 33 });
  T(c, b.text, x + 26, y + (66 - size * 1.25) / 2, size, ink, { fontWeight: "700" });
  if (b.tag) {
    R(c, x + 26 + tw + 14, y + 14, tagW, 38, solid ? "#ffffff" : th.accent, { cornerRadius: 19 });
    TC(c, b.tag, x + 26 + tw + 14 + tagW / 2, y + 23, 17, solid ? th.accent : "#ffffff", { fontWeight: "700" });
  }
  return 66 + 20;
}
/** 바탕이 아주 밝은가 (흰 배지 대신 색 배지를 쓸지) */
function contrastLight(bg: string): boolean {
  const n = parseInt(bg.slice(1), 16);
  return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255) > 690;
}

function headline(c: Ctx, sp: BannerSpec, th: Th, y: number, onPhoto: boolean): number {
  const h = sp.headline;
  if (!h.line1 && !h.line2) return 0;
  const font = sp.theme.titleFont;
  const size = Math.min(fit(h.line1, 46, 530, font), fit(h.line2, 46, 530, font));
  const lh = size * 1.36;
  const c1 = onPhoto ? "#ffffff" : th.ink;
  const c2 = h.emphasis === "color" ? (onPhoto ? th.accent2 : th.accent) : c1;
  const center = h.align === "center";
  if (h.emphasis === "marker" && h.line2) {
    const w2 = measure(h.line2, size, font);
    const x = center ? 312.5 - w2 / 2 : 50;
    R(c, x - 6, y + lh + size * 0.62, w2 + 12, size * 0.7, rgba(th.accent2, onPhoto ? 0.6 : 0.45));
  }
  const put = (t: string, yy: number, col: string) => (center ? TC(c, t, 312.5, yy, size, col, { font }) : T(c, t, 50, yy, size, col, { font }));
  if (h.line1) put(h.line1, y, c1);
  if (h.line2) put(h.line2, y + lh, c2);
  return lh * (h.line1 && h.line2 ? 2 : 1) + 18;
}

function sub(c: Ctx, sp: BannerSpec, th: Th, y: number, onPhoto: boolean): number {
  if (!sp.sub) return 0;
  const n = lines(sp.sub, 20, 525);
  T(c, sp.sub, 50, y, 20, onPhoto ? "rgba(255,255,255,0.92)" : th.muted, { w: 525, lineHeight: 1.55, align: sp.headline.align === "center" ? "center" : "left" });
  return n * 31 + GAP;
}

function callout(c: Ctx, sp: BannerSpec, th: Th, y: number): number {
  const [a, b] = [sp.callout.a, sp.callout.b];
  if (!a.join("") && !b.join("")) return 0;
  R(c, 35, y, 555, b.join("") ? 138 : 92, th.accent, { cornerRadius: 16 });
  if (a.join("")) spans(c, [{ text: a[0], fill: "#ffffff", size: 27, weight: "700" }, { text: a[1], fill: th.accent3, size: 36, weight: "700" }, { text: a[2], fill: "#ffffff", size: 27, weight: "700" }], 312.5, y + 24, "center");
  if (b.join("")) spans(c, [{ text: b[0], fill: "#ffffff", size: 21, weight: "600" }, { text: b[1], fill: th.accent3, size: 21, weight: "700" }, { text: b[2], fill: "#ffffff", size: 21, weight: "600" }], 312.5, y + 88, "center");
  return (b.join("") ? 138 : 92) + GAP;
}

function info(c: Ctx, sp: BannerSpec, th: Th, y: number): number {
  const inf = sp.info;
  if (inf.kind === "steps" && inf.items.length >= 2) {
    if (inf.eyebrow) TC(c, inf.eyebrow, 312.5, y, 27, th.accent, { font: "latin", italic: true });
    if (inf.title) TC(c, inf.title, 312.5, y + 42, fit(inf.title, 30, 525), th.ink);
    const n = inf.items.length;
    const xs = n === 2 ? [210, 415] : [132, 312.5, 493];
    const top = y + 106;
    inf.items.forEach((s, i) => {
      const cx = xs[i];
      const level = (i + 1) / n;
      R(c, cx - 33, top, 66, 122, th.soft, { cornerRadius: 33 });
      const h = 122 * (n === 3 ? [0.33, 0.62, 1][i] : level);
      R(c, cx - 33, top + 122 - h, 66, h, { from: th.accent2, to: th.accent, dir: "vertical" }, { cornerRadius: i === n - 1 ? 33 : [0, 0, 33, 33] });
      R(c, cx - 33, top, 66, 122, "rgba(0,0,0,0)", { cornerRadius: 33, stroke: th.accent, strokeWidth: 2.5 });
      TC(c, s.label, cx, top + 130, 21, th.accent, { font: "latin", italic: true });
      TC(c, s.title, cx, top + 158, fit(s.title, 30, 175, "gothic", "700"), i === n - 1 ? th.accent : th.ink, { fontWeight: "700" });
      T(c, s.desc, cx - 88, top + 202, fit(s.desc.split("\n")[0] ?? "", 16.5, 176, "gothic", "600"), th.ink, { fontWeight: "600", w: 176, align: "center", lineHeight: 1.6 });
    });
    return 106 + 202 + 56 + GAP;
  }
  if (inf.kind === "chips" && inf.chips.length) {
    const rows: string[][] = [];
    inf.chips.forEach((t, i) => (i % 2 ? rows[rows.length - 1].push(t) : rows.push([t])));
    rows.forEach((row, ri) => {
      const ws = row.map((t) => measure(t, 18, "gothic", "600") + 64);
      let x = 312.5 - (ws.reduce((p, q) => p + q, 0) + (row.length - 1) * 12) / 2;
      row.forEach((t, j) => {
        const yy = y + ri * 48;
        R(c, x, yy, ws[j], 38, th.soft, { cornerRadius: 19 });
        E(c, x + 22, yy + 19, 12, th.accent);
        TC(c, String(ri * 2 + j + 1), x + 22, yy + 9, 15, "#ffffff", { fontWeight: "700" });
        T(c, t, x + 44, yy + 8, 18, th.ink, { fontWeight: "600" });
        x += ws[j] + 12;
      });
    });
    return rows.length * 48 + GAP;
  }
  if (inf.kind === "checklist" && inf.chips.length) {
    let yy = y;
    if (inf.title) {
      TC(c, inf.title, 312.5, yy, fit(inf.title, 26, 525, "gothic", "700"), th.ink, { fontWeight: "700" });
      yy += 50;
    }
    const rows = Math.ceil(inf.chips.length / 2);
    R(c, 50, yy, 525, rows * 46 + 24, th.soft, { cornerRadius: 16 });
    inf.chips.forEach((t, i) => {
      const x = i % 2 ? 320 : 74;
      const ry = yy + 16 + Math.floor(i / 2) * 46;
      E(c, x + 11, ry + 12, 11, th.accent);
      TC(c, "✓", x + 11, ry + 3, 14, "#ffffff", { fontWeight: "700" });
      T(c, t, x + 32, ry + 1, fit(t, 18, 210, "gothic", "600"), th.ink, { fontWeight: "600" });
    });
    return yy - y + rows * 46 + 24 + GAP;
  }
  if (inf.kind === "compare" && sp.hero.kind !== "arch") {
    compareBars(c, sp, th, 217, y + 230, 190, 150);
    return 270 + GAP;
  }
  return 0;
}

function offer(c: Ctx, sp: BannerSpec, th: Th, y: number): number {
  const o = sp.offer;
  if (!o.title && !o.price) return 0;
  if (o.kind === "band") {
    R(c, 50, y, 525, 155, th.accent);
    if (o.eyebrow) T(c, o.eyebrow, 76, y + 22, 23, "rgba(255,255,255,0.85)", { font: "latin", italic: true });
    T(c, o.title, 76, y + 60, fit(o.title, 27, 250, "gothic", "700"), "#ffffff", { fontWeight: "700" });
    if (o.note && !o.note.includes("{original}")) T(c, o.note, 76, y + 106, 14.5, "rgba(255,255,255,0.85)");
    if (o.price) {
      const ps = fit(o.price, 66, 210, "gothic", "700");
      const pw = measure(o.price, ps, "gothic", "700");
      T(c, o.price, 526 - pw, y + 38, ps, "#ffffff", { fontWeight: "700", w: pw + 4 });
      T(c, "원", 530, y + 38 + ps * 0.55, 28, "#ffffff", { fontWeight: "700" });
    }
    return 155 + 18;
  }
  if (o.kind === "coupon") {
    const cx = o.percent ? 388 : 312.5;
    R(c, 50, y, 525, 240, "#ffffff", { cornerRadius: 16, stroke: th.accent, strokeWidth: 2, dash: [8, 6] });
    E(c, 575, y + 120, 15, th.bg);
    const ew = Math.min(260, measure(o.eyebrow || "COUPON", 17, "gothic", "700", false, 2) + 40);
    R(c, cx - ew / 2, y + 17, ew, 38, th.accent, { cornerRadius: 19 });
    TC(c, o.eyebrow || "COUPON", cx, y + 25, 17, "#ffffff", { fontWeight: "700", letterSpacing: 2 });
    TC(c, o.title, cx, y + 69, fit(o.title, 32, o.percent ? 290 : 480, "gothic", "700"), th.ink, { fontWeight: "700" });
    if (o.original) TC(c, o.original, cx, y + 115, 22, "#8a8a8a", { decoration: "line-through" });
    if (o.price) {
      const ps = fit(o.price, 78, o.percent ? 250 : 400, "gothic", "700");
      spans(c, [{ text: o.price, fill: th.accent, size: ps, weight: "700" }, { text: "원", fill: th.accent, size: 32, weight: "700" }], cx, y + 139, "center");
    }
    if (o.percent) {
      E(c, 140, y + 70, 100, th.accent2);
      TC(c, "첫 방문", 140, y + 5, 25, "#ffffff", { fontWeight: "700" });
      spans(c, [{ text: o.percent.replace("%", ""), fill: "#ffffff", size: 68, weight: "700" }, { text: "%", fill: "#ffffff", size: 34, weight: "700" }], 140, y + 29, "center");
      TC(c, "할인", 140, y + 109, 25, "#ffffff", { fontWeight: "700" });
    }
    return 240 + GAP;
  }
  // bigprice
  let yy = y;
  if (o.title) {
    TC(c, o.title, 312.5, yy, fit(o.title, 42, 525, "gothic", "700"), th.ink, { fontWeight: "700" });
    yy += 72;
  }
  if (o.original && o.note.includes("{original}")) {
    const [a, b] = o.note.split("{original}");
    spans(c, [{ text: a ?? "", fill: th.muted, size: 20 }, { text: o.original, fill: th.muted, size: 20, deco: "line-through" }, { text: b ?? "", fill: th.muted, size: 20 }], 312.5, yy, "center");
    yy += 32;
  } else if (o.note && !o.note.includes("{original}")) {
    // 원래 가격이 자료에 없어 지워졌으면 "{original} → 특별가" 줄은 통째로 뺀다
    TC(c, o.note, 312.5, yy, fit(o.note, 20, 525), th.muted);
    yy += 32;
  }
  if (o.price) {
    const ps = fit(o.price, 128, 420, "gothic", "700");
    spans(c, [{ text: o.price, fill: th.accent, size: ps, weight: "700" }, { text: "원", fill: th.accent, size: 52, weight: "700" }], 312.5, yy, "center");
    yy += ps * 1.18;
  }
  if (o.extra[0]) {
    R(c, 50, yy, 525, 52, "rgba(0,0,0,0)", { cornerRadius: 26, stroke: th.ink, strokeWidth: 2 });
    T(c, o.extra[0], 68, yy + 15, fit(o.extra[0], 17, o.extra[1] ? 320 : 480, "gothic", "700"), th.ink, { fontWeight: "700" });
    if (o.extra[1]) {
      const tw = measure(o.extra[1], 16, "gothic", "700") + 30;
      R(c, 567 - tw, yy + 6, tw, 40, th.ink, { cornerRadius: 20 });
      TC(c, o.extra[1], 567 - tw / 2, yy + 16, 16, "#ffffff", { fontWeight: "700" });
    }
    yy += 86;
  }
  if (o.program) {
    TC(c, o.program, 312.5, yy, fit(o.program, 25, 525, "gothic", "700"), th.accent, { fontWeight: "700" });
    yy += 42;
  }
  if (o.detail) {
    T(c, o.detail, 50, yy, 21, th.muted, { w: 525, align: "center", lineHeight: 1.65 });
    yy += lines(o.detail, 21, 525) * 35;
  }
  return yy - y + GAP;
}

function footer(c: Ctx, sp: BannerSpec, th: Th, f: Facts) {
  const y0 = FOOT;
  if (sp.disclaimer) T(c, sp.disclaimer, 50, y0, fit(sp.disclaimer, 13.5, 525), th.muted);
  R(c, 50, y0 + 30, 525, 1.2, rgba(th.ink, 0.18));
  R(c, 463, y0 + 50, 112, 32, th.accent, { cornerRadius: 16 });
  TC(c, f.cta, 519, y0 + 57, 14, "#ffffff", { fontWeight: "700" });
  if (f.qr) I(c, "qr", f.qr, 463, y0 + 90, 112, 112);
  else {
    R(c, 463, y0 + 90, 112, 112, "#ffffff", { stroke: rgba(th.ink, 0.3), strokeWidth: 1.5, dash: [4, 4] });
    TC(c, "QR", 519, y0 + 136, 18, th.muted, { fontWeight: "700" });
  }
  T(c, f.contactLabel, 50, y0 + 80, 18, th.ink);
  if (f.phone) T(c, f.phone, 48, y0 + 108, fit(f.phone, 50, 395, "gothic", "700"), th.ink, { fontWeight: "700" });
  if (f.address) T(c, f.address, 50, y0 + 186, fit(f.address, 14, 395), th.muted);
}

// ───────────────────────── 조립 ─────────────────────────

function run(c: Ctx, sp: BannerSpec, th: Th, H: number, photo: string | null): Run {
  const full = sp.hero.kind === "full";
  let y = 0;
  y += header(c, sp, th, y, full);
  y += full ? 0 : 8;
  y += hero(c, sp, th, y, H, photo) + (full ? 0 : GAP);
  y += ribbon(c, sp, th, y);
  const badgeTop = y;
  y += badge(c, sp, th, y, full);
  y += headline(c, sp, th, y, full);
  y += sub(c, sp, th, y, full);
  const textEnd = y;
  if (full) y += 30;
  y += callout(c, sp, th, y);
  y += info(c, sp, th, y);
  y += offer(c, sp, th, y);
  return { end: y, textEnd, badgeTop };
}

const dry = () => ({ k: 1, L: [] as Layer[], n: 0 });

/** 사진이 들어갈 자리가 모자라면 덜 중요한 블록부터 뺀다 */
function fitSpec(sp: BannerSpec, th: Th): { spec: BannerSpec; H: number } {
  let spec = sp;
  const drops: ((s: BannerSpec) => BannerSpec)[] = [
    (s) => ({ ...s, sub: "" }),
    (s) => ({ ...s, callout: { a: ["", "", ""], b: ["", "", ""] } }),
    (s) => (s.info.kind === "chips" || s.info.kind === "checklist" ? { ...s, info: { ...s.info, kind: "none" } } : s),
    (s) => ({ ...s, offer: { ...s.offer, detail: "" } }),
    (s) => ({ ...s, ribbon: { ...s.ribbon, sub: "" } }),
  ];
  for (let i = 0; ; i++) {
    const fixed = run(dry(), spec, th, 0, null).end;
    const H = Math.min(MAX_HERO, FOOT - 24 - fixed);
    if (H >= MIN_HERO[spec.hero.kind] || i >= drops.length) return { spec, H: Math.max(H, 200) };
    spec = drops[i](spec);
  }
}

export function composeSpec(raw: BannerSpec, f: Facts, photo: string | null, size: BannerSize): { background: string; layers: Layer[] } {
  const th = safeTheme(raw.theme);
  const { spec, H } = fitSpec(raw, th);
  const c: Ctx = { k: size.width / 625, L: [], n: 0 };
  R(c, 0, 0, 625, 1875, th.bg, { locked: true, stretch: true });
  if (spec.hero.kind === "full") {
    // 사진을 머리부터 제목 아래까지 깔고, 글 쪽을 어둡게, 끝은 바탕색으로 흐린다
    const m = run(dry(), spec, th, H, null);
    const end = m.textEnd + 140;
    I(c, "photo", photo, 0, 0, 625, end);
    R(c, 0, 0, 625, 270, { from: "rgba(10,30,40,0.38)", to: "rgba(10,30,40,0)", dir: "vertical" });
    R(c, 0, m.badgeTop - 140, 625, m.textEnd - m.badgeTop + 180, { from: "rgba(14,40,54,0)", to: "rgba(14,40,54,0.5)", dir: "vertical" });
    R(c, 0, end - 200, 625, 202, { from: rgba(th.bg, 0), to: th.bg, dir: "vertical" });
  }
  run(c, spec, th, H, photo);
  footer(c, spec, th, f);
  c.L[0].id = "bg";
  return { background: th.bg, layers: c.L };
}
