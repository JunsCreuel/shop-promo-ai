import type { BannerSize, Fill, FontKey, ImageLayer, Layer, ShapeLayer, TextLayer } from "../banner-editor/templates";
import { fontFamilyOf } from "../banner-editor/fonts";

/**
 * 정보형 X배너 엔진 (예뻐졌다 웰니스 스튜디오 실제 배너 3종을 기준으로 만든 섹션 배치).
 *
 * 배너 = 브랜드 머리 → 메인 사진 → 프로그램 배지 → 2줄 제목 → 부제 → 정보 블록(단계·칩·비교)
 *        → 혜택 상자(띠·쿠폰·큰 가격) → 유의사항 → 연락처 + QR
 *
 * - 좌표는 기준 배너(가로 625 기준)에서 잰 값이고, 실제 크기에 맞춰 곱한다 (X배너 1080×3240).
 * - 글 폭은 브라우저의 실제 글꼴로 재서(measure) 여러 색이 섞인 줄·가운데 맞춤을 정확히 한다.
 * - 사진·QR 외에는 전부 고칠 수 있는 글씨·도형이다. 가격·전화번호는 데이터 그대로 들어간다.
 */

export type InfoTemplateId = "moisture" | "event" | "lift";

export type InfoContent = {
  brand: { ko: string; en: string; sub: string };
  photo: string | null;
  /** 사진 옆 세로·큰 영문 장식 (MOISTURE, LIFT UP) */
  word?: string;
  /** 프로그램 배지: 두피 + 얼굴 리프팅 + 수분 [90분] */
  badge?: { text: string; tag?: string };
  /** 말풍선 2줄 (이벤트형) */
  bubble?: [string, string];
  /** 원형 도장 (작은 글, 큰 글) */
  stamp?: [string, string];
  /** 검정 띠 (제목, 작은 글) */
  ribbon?: [string, string];
  /** 2줄 제목. 둘째 줄이 강조 */
  headline: [string, string];
  sub?: string;
  steps?: { eyebrow: string; title: string; items: { label: string; title: string; desc: string }[] };
  chips?: string[];
  /** 강조 상자: 문장 2줄, [앞, 강조, 뒤] */
  callout?: [[string, string, string], [string, string, string]];
  compare?: { label: string; a: { name: string; value: number; unit: string }; b: { name: string; value: number; unit: string } };
  offer: {
    eyebrow?: string;
    title: string;
    note?: string;
    /** 원래 가격 (취소선) */
    original?: string;
    price: string;
    /** 할인율 원형 배지 (쿠폰형) */
    percent?: string;
    /** 추가 혜택 줄 (큰 가격형): [설명, 강조 꼬리표] */
    extra?: [string, string];
    /** 큰 가격 아래 프로그램 한 줄 + 설명 2줄 (큰 가격형) */
    program?: string;
    detail?: string;
  };
  disclaimer: string;
  contact: { label: string; phone: string; address: string; cta: string; qr: string | null };
};

export type InfoTheme = {
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  /** 사진 위 강조색 (수분형 둘째 줄) / 두 번째 강조색 (리프팅형 분홍) */
  accent2: string;
  /** 리프팅형 노란 강조 */
  accent3: string;
  /** 칩·쿠폰 바탕 */
  soft: string;
};

export const INFO_TEMPLATES: Record<InfoTemplateId, { name: string; desc: string; theme: InfoTheme }> = {
  moisture: {
    name: "사진 가득 · 단계 안내",
    desc: "큰 인물 사진 위에 제목, 아래에 관리 3단계와 혜택 띠",
    theme: { bg: "#dbe9ef", ink: "#1e2b31", muted: "#4a5a61", accent: "#1d5f7c", accent2: "#86d0f0", accent3: "#ffffff", soft: "#eef5f8" },
  },
  event: {
    name: "재미있는 이벤트 · 큰 가격",
    desc: "말풍선과 도장이 있는 사진, 한정 혜택 띠, 크게 보이는 특별가",
    theme: { bg: "#efebe4", ink: "#1d1d1d", muted: "#5b5b5b", accent: "#2e7cbf", accent2: "#2e7cbf", accent3: "#ffffff", soft: "#ffffff" },
  },
  lift: {
    name: "근거 강조 · 쿠폰",
    desc: "아치 사진과 비교 그래프, 단계 칩, 첫 방문 쿠폰",
    theme: { bg: "#fbf0b6", ink: "#1d1d1d", muted: "#555555", accent: "#1f6b5e", accent2: "#e8506b", accent3: "#ffd84d", soft: "#fdf7dc" },
  },
};

// ───────────────────────── 글 폭 재기 ─────────────────────────

let ctx: CanvasRenderingContext2D | null = null;
/** 실제 글꼴로 글 폭 재기 (브라우저 밖이면 어림값) */
export function measure(text: string, size: number, font: FontKey = "gothic", weight = "500", italic = false, ls = 0): number {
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

type Ctx = { k: number; L: Layer[]; n: number };
type TOpt = Partial<Omit<TextLayer, "id" | "kind" | "text" | "x" | "y" | "width" | "fontSize" | "fill">> & { w?: number };

function T(c: Ctx, text: string, x: number, y: number, size: number, fill: string, o: TOpt = {}) {
  const { w, ...rest } = o;
  const width = w ?? Math.max(10, measure(text, size, rest.font ?? "gothic", rest.fontWeight ?? "500", rest.italic, rest.letterSpacing ?? 0) + size * 0.6);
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
/** 가운데 맞춤 한 줄 (cx 기준). 캔버스가 줄을 바꾸지 않게 폭에 여유를 둔다 */
function TC(c: Ctx, text: string, cx: number, y: number, size: number, fill: string, o: TOpt = {}) {
  const w = measure(text, size, o.font ?? "gothic", o.fontWeight ?? "500", o.italic, o.letterSpacing ?? 0) + size * 0.6;
  T(c, text, cx - w / 2, y, size, fill, { ...o, w, align: "center" });
}
function R(c: Ctx, x: number, y: number, w: number, h: number, fill: Fill, o: Partial<ShapeLayer> = {}) {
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
function E(c: Ctx, cx: number, cy: number, r: number, fill: Fill, o: Partial<ShapeLayer> = {}) {
  c.L.push({ id: `e${c.n++}`, kind: "ellipse", x: Math.round((cx - r) * c.k), y: Math.round((cy - r) * c.k), width: Math.round(2 * r * c.k), height: Math.round(2 * r * c.k), fill, ...o, strokeWidth: o.strokeWidth ? o.strokeWidth * c.k : undefined });
}
function I(c: Ctx, id: string, src: string | null, x: number, y: number, w: number, h: number, o: Partial<ImageLayer> = {}) {
  const k = c.k;
  const rr = o.cornerRadius;
  c.L.push({ id, kind: "image", src, x: Math.round(x * k), y: Math.round(y * k), width: Math.round(w * k), height: Math.round(h * k), ...o, cornerRadius: Array.isArray(rr) ? rr.map((v) => v * k) : rr !== undefined ? rr * k : undefined });
}
/** 여러 색이 섞인 한 줄: [글, 색, 크기?] 들을 cx 가운데(또는 x 왼쪽)부터 이어 붙인다 */
function spans(c: Ctx, parts: { text: string; fill: string; size: number; weight?: TextLayer["fontWeight"]; deco?: TextLayer["decoration"] }[], x: number, baseY: number, align: "left" | "center", font: FontKey = "gothic") {
  const ws = parts.map((p) => measure(p.text, p.size, font, p.weight ?? "500"));
  let cur = align === "center" ? x - ws.reduce((a, b) => a + b, 0) / 2 : x;
  const maxSize = Math.max(...parts.map((p) => p.size));
  parts.forEach((p, i) => {
    // 캔버스가 앞뒤 공백을 지우므로, 공백 폭만큼 자리를 옮기고 글은 공백 없이 그린다
    const lead = p.text.length - p.text.trimStart().length;
    const body = p.text.trim();
    const shift = lead ? measure(p.text.slice(0, lead), p.size, font, p.weight ?? "500") : 0;
    // 글자 아래선을 맞춘다 (큰 글자 기준)
    if (body) T(c, body, cur + shift, baseY + (maxSize - p.size) * 0.82, p.size, p.fill, { font, fontWeight: p.weight ?? "500", decoration: p.deco, w: measure(body, p.size, font, p.weight ?? "500") + p.size * 0.6 });
    cur += ws[i];
  });
}
/** 한 줄이 maxW 안에 들어가도록 글자 크기를 줄인다 */
function fit(text: string, size: number, maxW: number, font: FontKey = "gothic", weight = "500", ls = 0): number {
  const w = measure(text, size, font, weight, false, ls);
  return w > maxW ? Math.floor((size * maxW) / w) : size;
}
function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ───────────────────────── 공통 블록 ─────────────────────────

/** 브랜드 머리 (예뻐졌다 / WELLNESS STUDIO / 웰니스 스튜디오) */
function header(c: Ctx, b: InfoContent["brand"], color: string, sub: string, align: "center" | "left", top: number, big: boolean) {
  const enSize = fit(b.en, big ? 60 : 50, 525, "latin", "600", 1);
  if (align === "center") {
    TC(c, b.ko, 312.5, top, big ? 36 : 28, color, { font: "serif", fontWeight: "500" });
    TC(c, b.en, 312.5, top + (big ? 46 : 40), enSize, color, { font: "latin", letterSpacing: 1 });
    TC(c, b.sub, 312.5, top + (big ? 128 : 108), big ? 17 : 15, sub, { letterSpacing: 4 });
  } else {
    T(c, b.ko, 50, top, 36, color, { font: "serif", fontWeight: "500" });
    T(c, b.en, 48, top + 46, enSize, color, { font: "latin", letterSpacing: 1 });
    T(c, b.sub, 50, top + 128, 17, sub, { letterSpacing: 4 });
  }
}

/** 유의사항 + 구분선 + 연락처(큰 전화번호·주소) + QR */
function footer(c: Ctx, f: InfoContent, th: InfoTheme, y0: number, align: "left" | "center") {
  if (align === "center") TC(c, f.disclaimer, 312.5, y0, fit(f.disclaimer, 13.5, 525), th.muted, { fontWeight: "500" });
  else T(c, f.disclaimer, 50, y0, fit(f.disclaimer, 13.5, 525), th.muted, { fontWeight: "500" });
  R(c, 50, y0 + 30, 525, 1.2, rgba(th.ink, 0.18));
  // 지금 예약하기 + QR
  R(c, 463, y0 + 50, 112, 32, th.accent === "#2e7cbf" ? th.ink : th.accent, { cornerRadius: 16 });
  TC(c, f.contact.cta, 519, y0 + 57, 14, "#ffffff", { fontWeight: "700" });
  if (f.contact.qr) I(c, "qr", f.contact.qr, 463, y0 + 90, 112, 112);
  else {
    R(c, 463, y0 + 90, 112, 112, "#ffffff", { stroke: rgba(th.ink, 0.3), strokeWidth: 1.5, dash: [4, 4] });
    TC(c, "QR", 519, y0 + 136, 18, th.muted, { fontWeight: "700" });
  }
  T(c, f.contact.label, 50, y0 + 80, 18, th.ink, { fontWeight: "500" });
  T(c, f.contact.phone, 48, y0 + 108, fit(f.contact.phone, 50, 395, "gothic", "700"), th.ink, { fontWeight: "700" });
  T(c, f.contact.address, 50, y0 + 186, fit(f.contact.address, 14, 395), th.muted, { fontWeight: "500" });
}

/** 프로그램 배지: 흰 알약 + 진한 꼬리표 */
function badge(c: Ctx, b: NonNullable<InfoContent["badge"]>, th: InfoTheme, x: number, y: number) {
  const size = fit(b.text, 27, 380, "gothic", "700");
  const tw = measure(b.text, size, "gothic", "700");
  const tagW = b.tag ? measure(b.tag, 17, "gothic", "700") + 26 : 0;
  const w = 26 + tw + (b.tag ? 14 + tagW : 0) + 22;
  R(c, x, y, w, 66, "#ffffff", { cornerRadius: 33 });
  T(c, b.text, x + 26, y + (66 - size * 1.25) / 2, size, th.accent, { fontWeight: "700" });
  if (b.tag) {
    R(c, x + 26 + tw + 14, y + 14, tagW, 38, th.accent, { cornerRadius: 19 });
    TC(c, b.tag, x + 26 + tw + 14 + tagW / 2, y + 23, 17, "#ffffff", { fontWeight: "700" });
  }
}

// ───────────────────────── 템플릿 1: 사진 가득 · 단계 안내 (수분) ─────────────────────────

function moisture(c: Ctx, f: InfoContent, th: InfoTheme) {
  R(c, 0, 0, 625, 1875, { from: "#e8f1f5", to: th.bg, dir: "vertical" }, { locked: true, stretch: true });
  I(c, "photo", f.photo, 0, 0, 625, 1300);
  R(c, 0, 0, 625, 270, { from: "rgba(10,30,40,0.35)", to: "rgba(10,30,40,0)", dir: "vertical" });
  R(c, 0, 600, 625, 440, { from: "rgba(16,48,64,0)", to: "rgba(16,48,64,0.42)", dir: "vertical" });
  R(c, 0, 1010, 625, 290, { from: rgba(th.bg, 0), to: th.bg, dir: "vertical" });
  header(c, f.brand, "#ffffff", "rgba(255,255,255,0.85)", "center", 52, false);
  if (f.word) T(c, f.word.toUpperCase(), 612, 190, 66, "rgba(255,255,255,0)", { font: "latin", rotation: 90, hollow: true, stroke: "rgba(255,255,255,0.75)", strokeWidth: 1.2, letterSpacing: 6 });
  if (f.badge) badge(c, f.badge, th, 50, 722);
  T(c, f.headline[0], 50, 805, fit(f.headline[0], 44, 530), "#ffffff", { fontWeight: "500" });
  T(c, f.headline[1], 50, 866, fit(f.headline[1], 44, 530), th.accent2, { fontWeight: "500" });
  if (f.sub) T(c, f.sub, 50, 952, 20, "rgba(255,255,255,0.92)", { w: 525, lineHeight: 1.55 });
  if (f.steps) {
    TC(c, f.steps.eyebrow, 312.5, 1056, 27, th.accent, { font: "latin", italic: true });
    TC(c, f.steps.title, 312.5, 1098, fit(f.steps.title, 30, 525), th.ink, { fontWeight: "500" });
    const xs = [132, 312.5, 493];
    const levels = [0.33, 0.62, 1];
    f.steps.items.slice(0, 3).forEach((s, i) => {
      const cx = xs[i];
      R(c, cx - 33, 1162, 66, 122, "#eef4f6", { cornerRadius: 33 });
      const h = 122 * levels[i];
      R(c, cx - 33, 1162 + 122 - h, 66, h, { from: th.accent2, to: th.accent, dir: "vertical" }, { cornerRadius: i === 2 ? 33 : [0, 0, 33, 33] });
      R(c, cx - 33, 1162, 66, 122, "rgba(0,0,0,0)", { cornerRadius: 33, stroke: th.accent, strokeWidth: 2.5 });
      TC(c, s.label, cx, 1292, 21, th.accent, { font: "latin", italic: true });
      TC(c, s.title, cx, 1320, fit(s.title, 30, 175, "gothic", "700"), i === 2 ? th.accent : th.ink, { fontWeight: "700" });
      T(c, s.desc, cx - 88, 1364, fit(s.desc.split("\n")[0], 16.5, 176, "gothic", "600"), th.ink, { fontWeight: "600", w: 176, align: "center", lineHeight: 1.6 });
    });
  }
  // 혜택 띠
  R(c, 50, 1440, 525, 155, th.accent);
  if (f.offer.eyebrow) T(c, f.offer.eyebrow, 76, 1462, 23, "rgba(255,255,255,0.85)", { font: "latin", italic: true });
  T(c, f.offer.title, 76, 1500, fit(f.offer.title, 27, 250, "gothic", "700"), "#ffffff", { fontWeight: "700" });
  if (f.offer.note) T(c, f.offer.note, 76, 1546, 14.5, "rgba(255,255,255,0.85)");
  const ps = fit(f.offer.price, 66, 210, "gothic", "700");
  const pw = measure(f.offer.price, ps, "gothic", "700");
  T(c, f.offer.price, 526 - pw, 1478, ps, "#ffffff", { fontWeight: "700", w: pw + 4 });
  T(c, "원", 530, 1478 + ps * 0.55, 28, "#ffffff", { fontWeight: "700" });
  footer(c, f, th, 1612, "left");
}

// ───────────────────────── 템플릿 2: 재미있는 이벤트 · 큰 가격 (고양이) ─────────────────────────

function event(c: Ctx, f: InfoContent, th: InfoTheme) {
  R(c, 0, 0, 625, 1875, th.bg, { locked: true, stretch: true });
  header(c, f.brand, th.ink, th.muted, "left", 52, true);
  R(c, 50, 228, 525, 1.5, rgba(th.ink, 0.15));
  I(c, "photo", f.photo, 0, 232, 625, 668);
  R(c, 0, 760, 625, 142, { from: rgba(th.bg, 0), to: th.bg, dir: "vertical" });
  if (f.bubble) {
    const w = Math.max(measure(f.bubble[0], 22), measure(f.bubble[1], 27, "gothic", "700")) + 52;
    R(c, 35, 268, w, 108, "#ffffff", { cornerRadius: 24 });
    R(c, 160, 360, 26, 26, "#ffffff", { rotation: 45 });
    T(c, f.bubble[0], 60, 290, 22, th.ink);
    T(c, f.bubble[1], 60, 326, 27, th.accent, { fontWeight: "700" });
  }
  if (f.stamp) {
    E(c, 518, 300, 76, th.accent);
    TC(c, f.stamp[0], 518, 268, 17, "#ffffff", { fontWeight: "600" });
    TC(c, f.stamp[1], 518, 292, fit(f.stamp[1], 32, 130, "gothic", "700"), "#ffffff", { fontWeight: "700" });
  }
  let y = 898;
  if (f.ribbon) {
    R(c, 50, y, 525, 120, "#1e1e1e", { cornerRadius: 6 });
    TC(c, `—  ${f.ribbon[0]}  —`, 312.5, y + 26, fit(`—  ${f.ribbon[0]}  —`, 30, 490, "gothic", "700"), "#ffffff", { fontWeight: "700" });
    TC(c, f.ribbon[1], 312.5, y + 79, 17, "#d0d0d0");
    y += 160;
  }
  TC(c, f.offer.title, 312.5, y, fit(f.offer.title, 42, 525, "gothic", "700"), th.ink, { fontWeight: "700" });
  if (f.offer.original && f.offer.note) {
    // "첫 방문 50% 이벤트가 [80,000원] → 입주민 특별가"
    const [a, b] = f.offer.note.split("{original}");
    spans(c, [{ text: a ?? "", fill: th.muted, size: 20 }, { text: f.offer.original, fill: th.muted, size: 20, deco: "line-through" }, { text: b ?? "", fill: th.muted, size: 20 }], 312.5, y + 72, "center");
  }
  const ps = fit(f.offer.price, 128, 420, "gothic", "700");
  spans(c, [{ text: f.offer.price, fill: th.accent, size: ps, weight: "700" }, { text: "원", fill: th.accent, size: 52, weight: "700" }], 312.5, y + 104, "center");
  y += 104 + ps * 1.18;
  if (f.offer.extra) {
    R(c, 50, y, 525, 52, "rgba(0,0,0,0)", { cornerRadius: 26, stroke: th.ink, strokeWidth: 2 });
    T(c, f.offer.extra[0], 68, y + 15, fit(f.offer.extra[0], 17, 320, "gothic", "700"), th.ink, { fontWeight: "700" });
    const tw = measure(f.offer.extra[1], 16, "gothic", "700") + 30;
    R(c, 567 - tw, y + 6, tw, 40, th.ink, { cornerRadius: 20 });
    TC(c, f.offer.extra[1], 567 - tw / 2, y + 16, 16, "#ffffff", { fontWeight: "700" });
    y += 86;
  }
  if (f.offer.program) TC(c, f.offer.program, 312.5, y, fit(f.offer.program, 25, 525, "gothic", "700"), th.accent, { fontWeight: "700" });
  if (f.offer.detail) T(c, f.offer.detail, 50, y + 42, 21, th.muted, { w: 525, align: "center", lineHeight: 1.65 });
  footer(c, f, th, 1612, "left");
}

// ───────────────────────── 템플릿 3: 근거 강조 · 쿠폰 (리프팅) ─────────────────────────

function lift(c: Ctx, f: InfoContent, th: InfoTheme) {
  R(c, 0, 0, 625, 1875, th.bg, { locked: true, stretch: true });
  header(c, f.brand, th.ink, th.muted, "center", 52, true);
  R(c, 0, 226, 625, 1.5, rgba(th.ink, 0.12));
  if (f.word) TC(c, f.word.toUpperCase(), 312.5, 236, fit(f.word.toUpperCase(), 150, 610, "latin", "600", 4), "rgba(0,0,0,0)", { font: "latin", hollow: true, stroke: th.accent, strokeWidth: 2.2, letterSpacing: 4 });
  I(c, "photo", f.photo, 55, 292, 375, 583, { cornerRadius: [187, 187, 0, 0] });
  if (f.stamp) {
    E(c, 418, 402, 60, "#5a9a43");
    TC(c, f.stamp[0], 418, 372, 17, "#ffffff", { fontWeight: "600" });
    TC(c, f.stamp[1], 418, 396, fit(f.stamp[1], 26, 110, "gothic", "700"), "#ffffff", { fontWeight: "700" });
  }
  if (f.compare) {
    const { a, b } = f.compare;
    R(c, 466, 497, 108, 32, th.accent, { cornerRadius: 16 });
    TC(c, f.compare.label, 520, 504, 15, "#ffffff", { fontWeight: "700" });
    // 값에 비례하는 막대 (가이드 Data Reactive)
    const max = Math.max(a.value, b.value) || 1;
    const bars = [
      { v: a, x: 455, color: th.accent },
      { v: b, x: 540, color: th.accent2 },
    ];
    for (const bar of bars) {
      const h = 178 * (bar.v.value / max);
      R(c, bar.x, 750 - h, 35, h, bar.color, { cornerRadius: [8, 8, 0, 0] });
      TC(c, `${bar.v.value}${bar.v.unit}`, bar.x + 17.5, 750 - h - 34, 24, bar.color, { fontWeight: "700" });
      TC(c, bar.v.name, bar.x + 17.5, 760, 16, th.ink, { fontWeight: "600" });
    }
  }
  if (f.badge) {
    const w = measure(f.badge.text, 24, "gothic", "700") + 50;
    R(c, 28, 802, w, 58, th.accent2, { cornerRadius: 29 });
    TC(c, f.badge.text, 28 + w / 2, 817, 24, "#ffffff", { fontWeight: "700" });
  }
  TC(c, f.headline[0], 312.5, 898, fit(f.headline[0], 46, 540, "serif", "500"), th.ink, { font: "serif", fontWeight: "500" });
  const h2 = fit(f.headline[1], 46, 540, "serif", "500");
  const w2 = measure(f.headline[1], h2, "serif", "500");
  R(c, 312.5 - w2 / 2 - 6, 986, w2 + 12, 32, "#f6b3c1");
  TC(c, f.headline[1], 312.5, 956, h2, th.ink, { font: "serif", fontWeight: "500" });
  if (f.callout) {
    R(c, 35, 1040, 555, 138, th.accent, { cornerRadius: 16 });
    const [l1, l2] = f.callout;
    spans(c, [{ text: l1[0], fill: "#ffffff", size: 27, weight: "700" }, { text: l1[1], fill: th.accent3, size: 36, weight: "700" }, { text: l1[2], fill: "#ffffff", size: 27, weight: "700" }], 312.5, 1064, "center");
    spans(c, [{ text: l2[0], fill: "#ffffff", size: 21, weight: "600" }, { text: l2[1], fill: th.accent3, size: 21, weight: "700" }, { text: l2[2], fill: "#ffffff", size: 21, weight: "600" }], 312.5, 1128, "center");
  }
  if (f.chips) {
    const rows: string[][] = [];
    f.chips.slice(0, 6).forEach((t, i) => (i % 2 ? rows[rows.length - 1].push(t) : rows.push([t])));
    rows.forEach((row, ri) => {
      const ws = row.map((t) => measure(t, 18, "gothic", "600") + 64);
      let x = 312.5 - (ws.reduce((a, b) => a + b, 0) + (row.length - 1) * 12) / 2;
      row.forEach((t, j) => {
        const n = ri * 2 + j + 1;
        const y = 1200 + ri * 48;
        R(c, x, y, ws[j], 38, th.soft, { cornerRadius: 19 });
        E(c, x + 22, y + 19, 12, "#8fb7a7");
        TC(c, String(n), x + 22, y + 9, 15, "#ffffff", { fontWeight: "700" });
        T(c, t, x + 44, y + 8, 18, th.ink, { fontWeight: "600" });
        x += ws[j] + 12;
      });
    });
  }
  // 쿠폰
  R(c, 50, 1375, 525, 240, "#ffffff", { cornerRadius: 16, stroke: th.accent, strokeWidth: 2, dash: [8, 6] });
  E(c, 575, 1495, 15, th.bg);
  R(c, 262, 1392, 252, 38, th.accent, { cornerRadius: 19 });
  TC(c, f.offer.eyebrow ?? "FIRST VISIT COUPON", 388, 1400, 17, "#ffffff", { fontWeight: "700", letterSpacing: 2 });
  TC(c, f.offer.title, 388, 1444, fit(f.offer.title, 32, 290, "gothic", "700"), th.ink, { fontWeight: "700" });
  if (f.offer.original) TC(c, f.offer.original, 388, 1490, 22, "#8a8a8a", { decoration: "line-through" });
  const ps = fit(f.offer.price, 78, 250, "gothic", "700");
  spans(c, [{ text: f.offer.price, fill: th.accent, size: ps, weight: "700" }, { text: "원", fill: th.accent, size: 32, weight: "700" }], 388, 1514, "center");
  if (f.offer.percent) {
    E(c, 140, 1445, 100, th.accent2);
    TC(c, "첫 방문", 140, 1380, 25, "#ffffff", { fontWeight: "700" });
    spans(c, [{ text: f.offer.percent.replace("%", ""), fill: "#ffffff", size: 68, weight: "700" }, { text: "%", fill: "#ffffff", size: 34, weight: "700" }], 140, 1404, "center");
    TC(c, "할인", 140, 1484, 25, "#ffffff", { fontWeight: "700" });
  }
  footer(c, f, th, 1642, "center");
}

/** 정보형 배너 그리기 (지금은 X배너 비율 1:3 기준) */
export function composeInfo(id: InfoTemplateId, f: InfoContent, size: BannerSize, theme?: Partial<InfoTheme>): { background: string; layers: Layer[] } {
  const th = { ...INFO_TEMPLATES[id].theme, ...theme };
  const c: Ctx = { k: size.width / 625, L: [], n: 0 };
  if (id === "moisture") moisture(c, f, th);
  else if (id === "event") event(c, f, th);
  else lift(c, f, th);
  // 바탕 판은 편집기에서 "bg" 로 찾는다
  const first = c.L[0];
  if (first) first.id = "bg";
  return { background: th.bg, layers: c.L };
}

/** 기준 배너 3종의 실제 내용 (예뻐졌다 웰니스 스튜디오) */
const CONTACT = { label: "예약 및 문의 · 네이버 예약 가능", phone: "010-9419-2121", address: "부산 남구 신선로 566 GS하이츠자이 401동 141-2호", cta: "지금 예약하기", qr: null };
const BRAND = { ko: "예뻐졌다", en: "WELLNESS STUDIO", sub: "웰니스 스튜디오" };
const DISCLAIMER = "※ 금액권 이용 고객님 한정 · 일반 결제 시 추가 요금 발생";

export const SAMPLE_CONTENT: Record<InfoTemplateId, InfoContent> = {
  moisture: {
    brand: BRAND,
    photo: null,
    word: "Moisture",
    badge: { text: "두피 + 얼굴 리프팅 + 수분", tag: "90분" },
    headline: ["찬바람에 바싹 마른 피부,", "수분으로 채우세요."],
    sub: "얼굴만 마르는 게 아니에요. 두피 · 모발 · 피부까지\n한 번에 채우는 수분 케어",
    steps: {
      eyebrow: "Deep Moisture Care",
      title: "비우고, 끌어올리고, 채우는 90분",
      items: [
        { label: "Step 1", title: "비우기", desc: "두피 딥클렌징\n승모근·데콜테 이완" },
        { label: "Step 2", title: "끌어올리기", desc: "얼굴 리프팅\n클렌징 · 맞춤 제품" },
        { label: "Step 3", title: "채우기", desc: "수분팩 집중 마무리\n모발 수분케어" },
      ],
    },
    offer: { eyebrow: "First Visit", title: "첫 방문 50% 이벤트", note: "※ 1인 1회 한정", price: "80,000" },
    disclaimer: DISCLAIMER,
    contact: CONTACT,
  },
  event: {
    brand: BRAND,
    photo: null,
    bubble: ["이런 계절엔 나도 관리한다냥", "넌 안 할 거냐옹?"],
    stamp: ["이벤트 기간", "딱 한 달!"],
    ribbon: ["용호동 입주민 한정 혜택", "자이 · 더블유 · 빌리브 · LG"],
    headline: ["", ""],
    offer: {
      title: "두피 · 얼굴 · 승모 관리",
      note: "첫 방문 50% 이벤트가 {original} → 입주민 특별가",
      original: "80,000원",
      price: "75,000",
      extra: ["+ 네이버 리뷰 작성 시 5,000원 추가 할인", "최대 10,000원 할인"],
      program: "두피 + 얼굴 리프팅 + 수분 · 90분 · 6단계 풀코스",
      detail: "두피 딥클렌징 · 승모근·데콜테 이완 · 얼굴 윤곽관리\n클렌징·맞춤 제품 · 수분팩 마무리 · 샴푸·모발케어",
    },
    disclaimer: `${DISCLAIMER} · 1인 1회 한정`,
    contact: CONTACT,
  },
  lift: {
    brand: BRAND,
    photo: null,
    word: "Lift up",
    stamp: ["리프팅은", "두피부터!"],
    compare: { label: "처짐 비교", a: { name: "두피", value: 1, unit: "cm" }, b: { name: "얼굴", value: 2.5, unit: "cm" } },
    badge: { text: "두피 + 얼굴 리프팅" },
    headline: ["얼굴 리프팅,", "두피부터 시작됩니다."],
    callout: [
      ["두피가 처지면 얼굴은 ", "2.5배", " 더 처집니다."],
      ["그래서 ", "두피부터 끌어올려야", " 얼굴이 올라갑니다."],
    ],
    chips: ["두피 딥클렌징", "두피 근막 리프팅", "목·승모근 이완", "얼굴 윤곽 리프팅", "수분팩 마무리", "샴푸 · 모발케어"],
    offer: { eyebrow: "FIRST VISIT COUPON", title: "두피 + 얼굴 리프팅", original: "160,000원", price: "80,000", percent: "50%" },
    disclaimer: "※ 1인 1회 한정 · 금액권 이용 고객님 한정 · 일반 결제 시 추가 요금 발생",
    contact: CONTACT,
  },
};
