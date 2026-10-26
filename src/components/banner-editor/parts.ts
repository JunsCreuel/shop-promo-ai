import type { BannerSize, FontKey, Layer, PathLayer, ShapeLayer, TextLayer } from "./templates";
import { measure } from "../auto-banner/draw";

/**
 * 정보 부품 (2026-10-26 사용자 레퍼런스: 장당 4~10만원짜리 프리미엄 X배너들).
 * 프리미엄 배너는 정보를 "꾸민 부품"으로 담는다: 그라데이션·테두리 큰 제목, 기울인 띠, 알약 체크 목록,
 * 원형 배지, 구역 띠, 한 글자 네모 칸, 큰 전화 띠, 시간표, 아이콘 격자, 검색창 모양, 세로 라벨 가격.
 * 모든 부품은 편집기에서 고칠 수 있는 레이어로 만들고 같은 group 을 달아 함께 움직이게 한다.
 * 좌표는 실제 픽셀, u = 짧은 변 1080 기준 배율. 각 부품은 { layers, height } 를 돌려준다.
 */

export type PartColors = {
  /** 주 색 (띠·알약·칸 바탕) */
  main: string;
  /** 주 색 위 글자 */
  onMain: string;
  /** 바탕 위 일반 글자 */
  ink: string;
  /** 강조 (체크·숫자·두 번째 색) */
  accent: string;
};
export type At = { x: number; y: number; w: number };
export type Part = { layers: Layer[]; height: number };

const r = Math.round;
/** 같은 색을 조금 진하게 (그라데이션 끝 색: 색이 탁해지지 않게 색상은 그대로) */
export function deepen(hex: string, k = 0.78): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k).toString(16).padStart(2, "0"));
  return `#${c.join("")}`;
}
const WEIGHTED: FontKey[] = ["sans", "gothic", "suit", "wanted", "serif"];
let seq = 0;
const gid = (name: string) => `${name}-${Date.now().toString(36)}${(seq++).toString(36)}`;

function kit(size: BannerSize, group: string) {
  const u = Math.min(size.width, size.height) / 1080;
  const L: Layer[] = [];
  let n = 0;
  const id = (k: string) => `${group}-${k}-${n++}`;
  const text = (k: string, t: string, x: number, y: number, w: number, fs: number, fill: string, o: Partial<TextLayer> & { font?: FontKey } = {}) => {
    const font = o.font ?? "gothic";
    const layer: TextLayer = { id: id(k), kind: "text", text: t, x: r(x), y: r(y), width: r(w), fontSize: r(fs), fontWeight: WEIGHTED.includes(font) ? (o.fontWeight ?? "700") : "400", fill, align: "center", lineHeight: 1.2, group, ...o, font };
    L.push(layer);
    return layer;
  };
  const rect = (k: string, x: number, y: number, w: number, h: number, fill: ShapeLayer["fill"], o: Partial<ShapeLayer> = {}) => {
    const layer: ShapeLayer = { id: id(k), kind: "rect", x: r(x), y: r(y), width: r(w), height: Math.max(1, r(h)), fill, group, ...o };
    L.push(layer);
    return layer;
  };
  const ellipse = (k: string, x: number, y: number, w: number, h: number, fill: ShapeLayer["fill"], o: Partial<ShapeLayer> = {}) => {
    const layer: ShapeLayer = { id: id(k), kind: "ellipse", x: r(x), y: r(y), width: r(w), height: r(h), fill, group, ...o };
    L.push(layer);
    return layer;
  };
  const icon = (k: string, shape: PathLayer["shape"], x: number, y: number, s: number, fill: string, rotation = 0) => {
    const layer: PathLayer = { id: id(k), kind: "path", shape, x: r(x), y: r(y), width: r(s), height: r(s), fill, rotation, group };
    L.push(layer);
    return layer;
  };
  /** 한 줄 폭에 맞는 글자 크기 */
  const fit = (t: string, w: number, max: number, font: FontKey = "gothic", weight = "700") => Math.min(max, (w * 0.96) / Math.max(1, ...t.split("\n").map((ln) => measure(ln, 100, font, weight, false, 0) / 100)));
  const widthOf = (t: string, fs: number, font: FontKey = "gothic", weight = "700") => measure(t, fs, font, weight, false, 0);
  return { u, L, text, rect, ellipse, icon, fit, widthOf };
}

/** 그라데이션 + 테두리 큰 제목 (골프·헬스 배너처럼). 둘째 줄을 더 크게 쓰면 강조가 된다 */
export function gradientTitle(size: BannerSize, at: At, title: string, c: PartColors, o: { font?: FontKey; glow?: boolean; to?: string } = {}): Part {
  const k = kit(size, gid("title"));
  const font = o.font ?? "heavy";
  const lines = title.split("\n").filter(Boolean);
  let y = at.y;
  lines.forEach((ln, i) => {
    const last = i === lines.length - 1 && lines.length > 1;
    const fs = k.fit(ln, at.w, (last ? 230 : 150) * k.u, font);
    k.text("t", ln, at.x, y, at.w, fs, last ? c.accent : c.ink, {
      font,
      gradient: last ? { from: c.accent, to: o.to ?? deepen(c.accent) } : undefined,
      stroke: "#ffffff",
      strokeWidth: Math.max(2, r(fs * 0.06)),
      shadow: o.glow ? { color: c.accent, blur: r(fs * 0.35) } : { color: "rgba(0,0,0,0.25)", blur: r(fs * 0.08), y: r(fs * 0.04) },
      lineHeight: 1.05,
    });
    y += fs * 1.08;
  });
  return { layers: k.L, height: y - at.y };
}

/** 기울인 띠 머리글 (예: 리뉴얼 BIG EVENT) */
export function diagonalBand(size: BannerSize, at: At, label: string, c: PartColors): Part {
  const k = kit(size, gid("band"));
  const h = 110 * k.u;
  k.rect("bg", at.x - at.w * 0.08, at.y, at.w * 1.16, h, { from: c.main, to: c.accent, dir: "horizontal" }, { rotation: -5 });
  const fs = k.fit(label, at.w * 0.9, h * 0.55);
  k.text("t", label, at.x, at.y + (h - fs * 1.2) / 2 - at.w * 0.02, at.w, fs, c.onMain, { rotation: -5, fontWeight: "800" });
  return { layers: k.L, height: h + at.w * 0.08 };
}

/** 알약 체크 목록 (진한 알약 + 체크 + 흰 글자) */
export function pillChecklist(size: BannerSize, at: At, items: string[], c: PartColors): Part {
  const k = kit(size, gid("check"));
  const list = items.filter((t) => t.trim()).slice(0, 5);
  const ph = 120 * k.u;
  const gap = 26 * k.u;
  list.forEach((t, i) => {
    const y = at.y + i * (ph + gap);
    k.rect("pill", at.x, y, at.w, ph, c.main, { cornerRadius: r(ph / 2), shadow: { color: "rgba(0,0,0,0.18)", blur: r(16 * k.u), y: r(6 * k.u) } });
    const s = ph * 0.42;
    k.icon("check", "check", at.x + ph * 0.42, y + (ph - s) / 2, s, c.accent);
    const tx = at.x + ph * 0.42 + s + ph * 0.25;
    const fs = k.fit(t, at.x + at.w - tx - ph * 0.35, ph * 0.38);
    k.text("t", t, tx, y + (ph - fs * 1.2) / 2, at.x + at.w - tx - ph * 0.3, fs, c.onMain, { align: "left", fontWeight: "700" });
  });
  return { layers: k.L, height: list.length ? list.length * (ph + gap) - gap : 0 };
}

/** 원형 배지 (예: 1만대 완판 · 첫 방문 20%). 테두리 톱니 + 금색 그라데이션 */
export function badge(size: BannerSize, at: At, big: string, small: string, c: PartColors, o: { gold?: boolean } = {}): Part {
  const k = kit(size, gid("badge"));
  const d = Math.min(at.w, 300 * k.u);
  const x = at.x + (at.w - d) / 2;
  const fill = o.gold ? { from: "#f6e2a0", to: "#b88a2c", dir: "diagonal" as const } : { from: c.accent, to: c.main, dir: "diagonal" as const };
  k.ellipse("edge", x, at.y, d, d, o.gold ? "#a8792a" : deepen(c.main), { shadow: { color: "rgba(0,0,0,0.25)", blur: r(14 * k.u), y: r(6 * k.u) } });
  k.ellipse("disc", x + d * 0.05, at.y + d * 0.05, d * 0.9, d * 0.9, fill);
  k.ellipse("ring", x + d * 0.1, at.y + d * 0.1, d * 0.8, d * 0.8, "rgba(0,0,0,0)", { stroke: o.gold ? "#fff4c8" : "#ffffff", strokeWidth: Math.max(1, r(3 * k.u)), dash: [r(10 * k.u), r(7 * k.u)] });
  const ink = o.gold ? "#3a2a08" : c.onMain;
  if (small) k.text("s", small, x + d * 0.12, at.y + d * 0.24, d * 0.76, k.fit(small, d * 0.7, d * 0.11), ink, { fontWeight: "700" });
  const fb = k.fit(big, d * 0.72, d * 0.3, "heavy");
  k.text("b", big, x + d * 0.1, at.y + (small ? d * 0.4 : (d - fb * 1.2) / 2), d * 0.8, fb, ink, { font: "heavy" });
  return { layers: k.L, height: d };
}

/** 구역 띠 (예: 국수류 NOODLE menu). 검정 띠 + 흰 글자, 왼쪽 정렬 */
export function sectionBar(size: BannerSize, at: At, label: string, c: PartColors): Part {
  const k = kit(size, gid("section"));
  const h = 84 * k.u;
  k.rect("bg", at.x, at.y, at.w, h, c.main);
  const fs = k.fit(label, at.w * 0.9, h * 0.55);
  k.text("t", label, at.x + h * 0.3, at.y + (h - fs * 1.2) / 2, at.w - h * 0.6, fs, c.onMain, { align: "left", fontWeight: "700" });
  return { layers: k.L, height: h };
}

/** 한 글자씩 네모 칸 (예: 검·진·센·터) */
export function charBoxes(size: BannerSize, at: At, word: string, c: PartColors): Part {
  const k = kit(size, gid("chars"));
  const chars = [...word.replace(/\s+/g, "")].slice(0, 8);
  if (!chars.length) return { layers: [], height: 0 };
  const gap = 18 * k.u;
  const s = Math.min(170 * k.u, (at.w - gap * (chars.length - 1)) / chars.length);
  const x0 = at.x + (at.w - (s * chars.length + gap * (chars.length - 1))) / 2;
  chars.forEach((ch, i) => {
    const x = x0 + i * (s + gap);
    k.rect("box", x, at.y, s, s, c.main, { cornerRadius: r(s * 0.08) });
    k.text("t", ch, x, at.y + s * 0.14, s, s * 0.6, c.onMain, { fontWeight: "800" });
  });
  return { layers: k.L, height: s };
}

/** 큰 전화 띠 (맨 아래 한 덩어리: 작은 라벨 + 큰 전화번호 + 가게 이름) */
export function phoneBand(size: BannerSize, y: number, label: string, phone: string, name: string, c: PartColors): Part {
  const k = kit(size, gid("phone"));
  const W = size.width;
  const h = Math.min(size.height * 0.16, 330 * k.u);
  k.rect("bg", 0, y, W, h, c.main);
  const pad = W * 0.07;
  let ty = y + h * 0.14;
  const lines = [name, label].filter(Boolean).join("  ·  ");
  if (lines) {
    const fs = k.fit(lines, W - pad * 2, h * 0.17);
    k.text("l", lines, pad, ty, W - pad * 2, fs, c.onMain, { fontWeight: "700" });
    ty += fs * 1.35;
  }
  const fp = k.fit(phone, W - pad * 2, h * 0.42, "gothic", "800");
  k.text("p", phone, pad, ty, W - pad * 2, fp, c.onMain, { fontWeight: "800", stroke: c.accent, strokeWidth: Math.max(2, r(fp * 0.05)), letterSpacing: r(fp * 0.01) });
  return { layers: k.L, height: h };
}

/** 시간표 (예: 진료 시간). 알약 제목 + "요일 | 시간" 줄 */
export function timeTable(size: BannerSize, at: At, title: string, rows: { label: string; value: string }[], c: PartColors): Part {
  const k = kit(size, gid("time"));
  let y = at.y;
  const th = 72 * k.u;
  const tw = k.widthOf(title, th * 0.5) + th * 1.2;
  k.rect("tbg", at.x + (at.w - tw) / 2, y, tw, th, c.main, { cornerRadius: r(th / 2) });
  k.text("tt", title, at.x + (at.w - tw) / 2, y + th * 0.2, tw, th * 0.5, c.onMain, { fontWeight: "700" });
  y += th + 30 * k.u;
  const fs = 44 * k.u;
  for (const [i, row] of rows.slice(0, 6).entries()) {
    k.text(`l${i}`, row.label, at.x, y, at.w * 0.38, fs, c.ink, { align: "left", fontWeight: "500", letterSpacing: r(fs * 0.25) });
    k.text(`v${i}`, row.value, at.x + at.w * 0.38, y, at.w * 0.62, fs, c.ink, { align: "right", fontWeight: "600" });
    y += fs * 1.7;
  }
  return { layers: k.L, height: y - at.y };
}

/** 선 아이콘 격자 (2열, 칸마다 아이콘 + 이름, 가는 구분선) */
export function iconGrid(size: BannerSize, at: At, items: { icon: PathLayer["shape"]; label: string }[], c: PartColors): Part {
  const k = kit(size, gid("icons"));
  const list = items.slice(0, 6);
  const cols = 2;
  const cw = at.w / cols;
  const ch = cw * 0.82;
  list.forEach((it, i) => {
    const cx = at.x + (i % cols) * cw;
    const cy = at.y + Math.floor(i / cols) * ch;
    const s = cw * 0.34;
    k.icon("i", it.icon, cx + (cw - s) / 2, cy + ch * 0.12, s, c.main);
    const fs = k.fit(it.label, cw * 0.8, 42 * k.u);
    k.text("t", it.label, cx, cy + ch * 0.12 + s + ch * 0.08, cw, fs, c.ink, { fontWeight: "600" });
  });
  const rows = Math.ceil(list.length / cols);
  k.rect("v", at.x + cw - 1, at.y + ch * 0.08, 2 * k.u, rows * ch - ch * 0.16, "rgba(0,0,0,0.18)");
  for (let i = 1; i < rows; i++) k.rect("h", at.x + cw * 0.06, at.y + i * ch, at.w - cw * 0.12, 2 * k.u, "rgba(0,0,0,0.18)");
  return { layers: k.L, height: rows * ch };
}

/** 검색창 모양 (예: 네이버에서 "가게 이름" 검색). 특정 회사 로고 대신 돋보기 모양 */
export function searchBar(size: BannerSize, at: At, keyword: string, c: PartColors): Part {
  const k = kit(size, gid("search"));
  const h = 96 * k.u;
  k.rect("bg", at.x, at.y, at.w, h, "#ffffff", { cornerRadius: r(h / 2), stroke: c.accent, strokeWidth: r(5 * k.u) });
  k.rect("mark", at.x + h * 0.28, at.y + h * 0.22, h * 0.56, h * 0.56, c.accent, { cornerRadius: r(h * 0.12) });
  k.text("m", "검색", at.x + h * 0.28, at.y + h * 0.36, h * 0.56, h * 0.22, "#ffffff", { fontWeight: "800" });
  const fs = k.fit(keyword, at.w - h * 2.4, h * 0.42);
  k.text("t", keyword, at.x + h * 1.05, at.y + (h - fs * 1.2) / 2, at.w - h * 2.2, fs, "#1a1a1a", { align: "left", fontWeight: "700" });
  k.ellipse("go", at.x + at.w - h * 0.85, at.y + h * 0.2, h * 0.6, h * 0.6, c.accent);
  return { layers: k.L, height: h };
}

/** 세로 라벨 + 초대형 가격 (헬스장 배너처럼: 그룹 250,000원) */
export function priceRows(size: BannerSize, at: At, rows: { label: string; price: string }[], c: PartColors): Part {
  const k = kit(size, gid("price"));
  let y = at.y;
  for (const [i, row] of rows.slice(0, 4).entries()) {
    const num = row.price.replace(/원$/, "");
    const fs = k.fit(num, at.w * 0.7, 190 * k.u, "display");
    const lab = [...row.label.replace(/\s+/g, "")].slice(0, 3).join("\n");
    k.text(`l${i}`, lab, at.x, y + fs * 0.12, fs * 0.36, fs * 0.3, c.accent, { fontWeight: "800", lineHeight: 1.05 });
    k.text(`p${i}`, num, at.x + fs * 0.42, y, at.w * 0.78, fs, c.ink, { font: "display", align: "left", shadow: { color: "rgba(0,0,0,0.35)", blur: r(fs * 0.08), y: r(fs * 0.03) } });
    const nw = Math.min(at.w * 0.78, k.widthOf(num, fs, "display", "400"));
    k.text(`w${i}`, "원", at.x + fs * 0.46 + nw, y + fs * 0.55, fs * 0.4, fs * 0.32, c.ink, { align: "left", fontWeight: "700" });
    y += fs * 1.15;
  }
  return { layers: k.L, height: y - at.y };
}

// ───────────────────────── 편집기 "부품" 목록 ─────────────────────────

export type PartPreset = { id: string; label: string; build: (size: BannerSize, at: At, c: PartColors) => Part };

/** 편집기 왼쪽 "부품" 칸에서 누르면 캔버스 가운데에 넣는다 (글은 넣은 뒤 고친다) */
export const PART_PRESETS: PartPreset[] = [
  { id: "gradientTitle", label: "그라데이션 큰 제목", build: (s, at, c) => gradientTitle(s, at, "스크린골프는\n골프존", c, { to: "#e2312b" }) },
  { id: "glowTitle", label: "빛나는 영문 제목", build: (s, at, c) => gradientTitle(s, at, "MAKE YOUR\nBODY", { ...c, accent: "#c6ff3d", main: "#7ddc1f" }, { glow: true }) },
  { id: "diagonalBand", label: "기울인 띠", build: (s, at, c) => diagonalBand(s, at, "리뉴얼 BIG EVENT", c) },
  { id: "pillChecklist", label: "알약 체크 목록", build: (s, at, c) => pillChecklist(s, at, ["최고급 시설 완비", "전체 개인룸 완비", "장비 전면 교체 완료"], c) },
  { id: "badge", label: "금색 원형 배지", build: (s, at, c) => badge(s, { ...at, w: at.w * 0.4, x: at.x + at.w * 0.3 }, "1만대", "누적 판매", c, { gold: true }) },
  { id: "sectionBar", label: "구역 띠", build: (s, at, c) => sectionBar(s, at, "국수류 NOODLE menu", { ...c, main: "#111111", onMain: "#ffffff" }) },
  { id: "charBoxes", label: "한 글자 네모 칸", build: (s, at, c) => charBoxes(s, at, "검진센터", c) },
  { id: "priceRows", label: "큰 가격 (세로 라벨)", build: (s, at, c) => priceRows(s, at, [{ label: "그룹", price: "250,000원" }, { label: "개인", price: "600,000원" }], c) },
  { id: "timeTable", label: "영업 시간표", build: (s, at, c) => timeTable(s, at, "영업 시간", [{ label: "평 일", value: "10:00 ~ 20:00" }, { label: "토요일", value: "10:00 ~ 17:00" }, { label: "점심시간", value: "13:00 ~ 14:00" }], c) },
  { id: "iconGrid", label: "아이콘 격자", build: (s, at, c) => iconGrid(s, at, [{ icon: "star", label: "1:1 맞춤" }, { icon: "heart", label: "친절 상담" }, { icon: "check", label: "정품 사용" }, { icon: "pin", label: "주차 가능" }], c) },
  { id: "searchBar", label: "검색창 모양", build: (s, at, c) => searchBar(s, at, "우리 가게 이름", c) },
  { id: "phoneBand", label: "아래 전화 띠", build: (s, _at, c) => phoneBand(s, s.height - Math.min(s.height * 0.16, (330 * Math.min(s.width, s.height)) / 1080), "상담 문의", "010-1234-5678", "우리 가게", c) },
];
