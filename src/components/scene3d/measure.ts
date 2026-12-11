import type { BannerSize, Fill, Layer, ShapeLayer, TextLayer } from "../banner-editor/templates";
import { textHeight, textWidth } from "../auto-banner/compose";
import { SCENE_UNIT, contrast, type SceneItem, type SceneRole, type SceneSpec } from "./spec";

/**
 * 재는 코드 (2026-11-12, 자동화 루프 순서 2번 docs/design/automation-loop.md 5-2).
 * 3D 장면(spec)과 평면 레이어(composeFree)가 화면에서 차지하는 네모를 계산해, AI 없이 숫자로 판정한다.
 *  - overlap  겹침: 입체 제목·주인공·장식이 평면 글자·정보 카드를 덮는지, 입체 제목과 주인공이 서로 부딪히는지
 *  - edge     가장자리: 입체 제목·주인공이 화면 밖으로 나가거나 가장자리에 너무 붙는지, 평면 글자가 화면 밖으로 나가는지
 *  - contrast 대비: 평면 글자색과 그 밑 색(바탕·판을 겹쳐 계산), 입체 글자색과 바탕
 * 계산은 어림값이다: 입체 글자는 글자 수로 너비를 어림하고(한글 0.92·숫자 0.6 글자 높이), 소품은 크기 s 의 네모,
 * 원근은 render.ts 와 같은 카메라로 z 만큼 키운다. 그래서 기준에 약간의 여유를 둔다 (아래 LIMIT).
 * three 를 부르지 않는 순수 계산이라 화면·서버·테스트 어디서나 쓴다.
 */

export type MBox = { x: number; y: number; w: number; h: number };
export type MeasureKind = "overlap" | "edge" | "contrast";
export type MeasureIssue = {
  kind: MeasureKind;
  a: string;
  b?: string;
  /** 겹침 = 덮인 비율, 가장자리 = 나간 px, 대비 = 대비값 */ value: number;
};
export type MeasuredBox = {
  name: string;
  from: "3d" | "flat";
  role: SceneRole | "text" | "panel";
  box: MBox;
};
export type Measure = {
  ok: boolean;
  issues: MeasureIssue[];
  counts: Record<MeasureKind, number>;
  boxes: MeasuredBox[];
};

/** 기준값 (어림 계산이라 조금 너그럽게) */
export const LIMIT = {
  /** 평면 글자·카드가 입체 물체에 이만큼 넘게 덮이면 겹침 */
  overlap: 0.04,
  /** 입체 제목과 주인공이 작은 쪽 넓이의 이만큼 넘게 겹치면 겹침 */
  clash: 0.08,
  /** 입체 제목·주인공이 화면 가장자리에서 짧은 변의 이만큼은 떨어져야 */
  margin: 0.02,
  /**
   * 평면 글자 대비: 큰 글자 2.5, 작은 글자 3.5. WCAG(3·4.5)보다 조금 낮다 — 3.0 으로 재 보니 주황 강조색 가격·머리글이
   * 모든 시안에서 걸려 판정이 쓸모없어졌다. 평가(좋음/별로)와 맞춰 보며 조정한다. 입체 글자는 옆면·그림자가 받쳐 주어 2
   */
  textLarge: 2.5,
  textSmall: 3.5,
  text3d: 2,
} as const;

// ── 색 ──
type RGBA = [number, number, number, number];
function parseColor(c: string): RGBA | null {
  const s = c.trim().toLowerCase();
  let m = /^#([0-9a-f]{6})$/.exec(s);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return [...m[1].split("").map((h) => parseInt(h + h, 16)), 1] as RGBA;
  m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (m) {
    const p = m[1].split(",").map((v) => parseFloat(v));
    if (p.length >= 3 && p.slice(0, 3).every((v) => Number.isFinite(v)))
      return [p[0], p[1], p[2], Number.isFinite(p[3]) ? p[3] : 1];
  }
  return null;
}
const toHex = (c: number[]) =>
  `#${c
    .slice(0, 3)
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
/** 위 색(투명도 a)을 아래 색 위에 얹은 색 */
const over = (top: RGBA, under: number[], a = top[3]) =>
  [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a));
/** 채우기 색을 점 (x, y) 에서 (그라데이션은 위치에 맞춰 섞음) */
function fillAt(
  f: Fill,
  l: { x: number; y: number; width: number; height: number },
  x: number,
  y: number,
): RGBA | null {
  if (typeof f === "string") return parseColor(f);
  const a = parseColor(f.from);
  const b = parseColor(f.to);
  if (!a || !b) return a ?? b;
  const tx = (x - l.x) / Math.max(1, l.width);
  const ty = (y - l.y) / Math.max(1, l.height);
  const t = Math.max(
    0,
    Math.min(1, f.dir === "horizontal" ? tx : f.dir === "vertical" ? ty : (tx + ty) / 2),
  );
  return a.map((v, i) => v + (b[i] - v) * t) as RGBA;
}

// ── 네모 ──
const area = (b: MBox) => Math.max(0, b.w) * Math.max(0, b.h);
function inter(a: MBox, b: MBox): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}
const inside = (b: MBox, x: number, y: number) =>
  x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

/** 입체 글자 한 줄의 어림 크기 (글자 높이 1 기준 너비·높이) — render.ts text3d 의 자간 0.08 과 같게 */
function glyphRun(t: string): { w: number; h: number } {
  let w = 0;
  let hangul = false;
  for (const ch of t) {
    if (/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(ch)) {
      w += 0.92 + 0.08;
      hangul = true;
    } else if (ch === " ") w += 0.3;
    else w += (/[%@&wmWM]/.test(ch) ? 0.8 : 0.6) + 0.08;
  }
  return { w: Math.max(0.1, w - 0.08), h: hangul ? 0.86 : 0.74 };
}
/** 소품이 크기 s 네모 안에서 실제로 차지하는 비율 (render.ts prop3d 에서 줄여 그리는 것) */
const PROP_FILL: Partial<Record<SceneItem["kind"], number>> = {
  pencil: 0.8,
  dumbbell: 0.78,
  capsule: 0.86,
  pill: 0.8,
  jar: 0.94,
  cup: 0.96,
};

/** render.ts 와 같은 카메라: 화면 높이가 세계 UH 칸, 시야 반각 8° (가로로 길면 좁힘) */
function projector(spec: SceneSpec) {
  const UW = spec.w / SCENE_UNIT;
  const UH = spec.h / SCENE_UNIT;
  const half = Math.tan((8 * Math.PI) / 180) / Math.max(1, UW / UH);
  const dist = UH / 2 / half;
  return (x: number, y: number, z: number, w: number, h: number): MBox => {
    const f = dist / Math.max(1, dist - z);
    const cx = spec.w / 2 + x * SCENE_UNIT * f;
    const cy = spec.h / 2 - y * SCENE_UNIT * f;
    const pw = w * SCENE_UNIT * f;
    const ph = h * SCENE_UNIT * f;
    return { x: cx - pw / 2, y: cy - ph / 2, w: pw, h: ph };
  };
}

/** 입체 물체 하나가 화면에서 차지하는 네모 */
export function sceneBox(spec: SceneSpec, it: SceneItem): MBox {
  const proj = projector(spec);
  if (it.kind === "text") {
    const g = glyphRun(it.text);
    const k = Math.min(it.w / g.w, it.h / g.h);
    // 살짝 돌린 만큼(옆면이 보임) 4% 여유
    return proj(it.x, it.y, it.z + it.depth, g.w * k * 1.04, g.h * k * 1.04);
  }
  const s = it.s * (PROP_FILL[it.kind] ?? 0.92);
  return proj(it.x, it.y, it.z, s, s);
}

const ROLE_NAME: Record<SceneRole, string> = { title: "입체 제목", hero: "주인공", decor: "장식" };
function itemName(it: SceneItem, i: number): string {
  const role = it.role ?? "decor";
  return it.kind === "text"
    ? `${ROLE_NAME[role]} "${it.text}"`
    : `${ROLE_NAME[role]} ${it.kind}#${i}`;
}

/** 평면 레이어 이름 (관리자 화면에 보일 말) */
const FLAT_NAME: [RegExp, string][] = [
  [/^fr-label/, "머리글"],
  [/^fr-chip-bg/, "알약 판"],
  [/^fr-chip/, "알약 글"],
  [/^fr-menu-card/, "가격 카드"],
  [/^fr-menu-\d+-n/, "메뉴 이름"],
  [/^fr-menu-\d+-p/, "가격"],
  [/^fr-period/, "기간"],
  [/^fr-phone/, "전화"],
  [/^fr-meta/, "주소"],
  [/^fr-offer/, "혜택"],
  [/^fr-sub/, "부제"],
  [/^fr-title/, "제목"],
  [/^fr-tile/, "가격 타일"],
];
const flatName = (l: Layer) => {
  const hit = FLAT_NAME.find(([re]) => re.test(l.id));
  const base = hit ? hit[1] : "정보 부품";
  return l.kind === "text" && l.text.trim() ? `${base} "${l.text.trim().slice(0, 14)}"` : base;
};

/** 평면 글자가 실제로 차지하는 네모 (칸 너비가 아니라 글자 길이만큼, 정렬에 맞춰) */
export function textBox(l: TextLayer): MBox {
  const ls = l.letterSpacing ?? 0;
  const lh = l.lineHeight ?? 1.25;
  const widest = Math.max(...l.text.split("\n").map((line) => textWidth(line, l.fontSize, ls)), 1);
  const w = Math.min(l.width, widest);
  const x =
    l.align === "center" ? l.x + (l.width - w) / 2 : l.align === "right" ? l.x + l.width - w : l.x;
  // 글자 너비는 어림값이라 칸보다 조금 넘쳐도 줄이 바뀐다고 보지 않는다 (15% 여유)
  return { x, y: l.y, w, h: textHeight(l.text, l.fontSize, l.width * 1.15, lh, ls) };
}

const visibleText = (l: TextLayer) => Boolean(l.text.trim()) && !l.hollow && (l.opacity ?? 1) > 0.1;
/** 정보 카드·알약 판처럼 덮이면 안 되는 판 (바탕·장면 그림·투명 판·아주 작은 점은 뺀다) */
function isPanel(l: Layer, W: number, H: number): l is ShapeLayer {
  if ((l.kind !== "rect" && l.kind !== "ellipse") || l.id === "bg" || (l.opacity ?? 1) < 0.1)
    return false;
  if (l.width * l.height < W * H * 0.004) return false;
  const c = typeof l.fill === "string" ? parseColor(l.fill) : parseColor(l.fill.from);
  return Boolean(c && c[3] > 0.05);
}

/** 점 (x, y) 에서 index 번째 레이어 아래에 보이는 색 (바탕부터 판들을 차례로 얹음, 장면 그림·사진은 모름 → 건너뜀) */
function colorUnder(layers: Layer[], index: number, x: number, y: number): number[] | null {
  let c: number[] | null = [255, 255, 255];
  for (let i = 0; i < index; i++) {
    const l = layers[i];
    // 사진 위 글자는 색을 모른다 (사진이 덮으면 그 아래는 다시 계산, 장면 그림은 투명 바탕이라 건너뜀)
    if (
      l.kind === "image" &&
      l.id !== "fr-scene" &&
      l.src &&
      inside({ x: l.x, y: l.y, w: l.width, h: l.height }, x, y)
    ) {
      c = null;
      continue;
    }
    if (l.kind !== "rect" && l.kind !== "ellipse") continue;
    if (!inside({ x: l.x, y: l.y, w: l.width, h: l.height }, x, y)) continue;
    const f = fillAt(l.fill, l, x, y);
    if (!f) continue;
    const alpha = f[3] * (l.opacity ?? 1);
    // 사진 위에 반투명 판이면 여전히 모름, 거의 불투명하면 그 판 색
    if (!c) c = alpha > 0.9 ? f.slice(0, 3) : null;
    else c = over(f, c, alpha);
  }
  return c;
}

/**
 * 3D 장면 + 평면 레이어를 재서 문제 목록을 낸다. spec 이 없으면(평면 배치) 평면 글자의 가장자리·대비만.
 * real = 그린 뒤 render.ts 가 돌려준 물체마다의 실제 네모 (있으면 어림 대신 그것을 쓴다: 두께·기울기·글꼴 모양이 들어감)
 */
export function measureDesign(
  spec: SceneSpec | null,
  layers: Layer[],
  size: BannerSize,
  real?: (MBox | null)[],
): Measure {
  const W = size.width;
  const H = size.height;
  const issues: MeasureIssue[] = [];
  const boxes: MeasuredBox[] = [];

  const solid = spec
    ? spec.items.map((it, i) => ({
        it,
        name: itemName(it, i),
        role: (it.role ?? "decor") as SceneRole,
        box: real?.[i] ?? sceneBox(spec, it),
      }))
    : [];
  for (const s of solid) boxes.push({ name: s.name, from: "3d", role: s.role, box: s.box });

  const flat: { l: Layer; index: number; name: string; box: MBox; role: "text" | "panel" }[] = [];
  layers.forEach((l, index) => {
    if (l.kind === "text" && visibleText(l))
      flat.push({ l, index, name: flatName(l), box: textBox(l), role: "text" });
    else if (isPanel(l, W, H))
      flat.push({
        l,
        index,
        name: flatName(l),
        box: { x: l.x, y: l.y, w: l.width, h: l.height },
        role: "panel",
      });
  });
  for (const f of flat) boxes.push({ name: f.name, from: "flat", role: f.role, box: f.box });

  // ── 겹침: 입체 물체가 평면 글자·판을 덮는지 ──
  for (const f of flat) {
    // 판은 가장 많이 덮은 물체 하나만, 글자는 물체마다
    for (const s of solid) {
      const k = inter(s.box, f.box) / Math.max(1, area(f.box));
      if (k > LIMIT.overlap)
        issues.push({ kind: "overlap", a: s.name, b: f.name, value: round(k) });
    }
  }
  // ── 겹침: 입체 제목 ↔ 주인공 ──
  for (const t of solid.filter((s) => s.role === "title"))
    for (const h of solid.filter((s) => s.role === "hero")) {
      const k = inter(t.box, h.box) / Math.max(1, Math.min(area(t.box), area(h.box)));
      if (k > LIMIT.clash) issues.push({ kind: "overlap", a: t.name, b: h.name, value: round(k) });
    }

  // ── 가장자리 ──
  const m = Math.min(W, H) * LIMIT.margin;
  const outBy = (b: MBox, pad: number) =>
    Math.max(pad - b.x, pad - b.y, b.x + b.w - (W - pad), b.y + b.h - (H - pad), 0);
  for (const s of solid) {
    if (s.role === "decor") continue; // 장식은 일부러 가장자리에 반쯤 걸친다
    const d = outBy(s.box, m);
    if (d > 0) issues.push({ kind: "edge", a: s.name, value: Math.round(d) });
  }
  for (const f of flat) {
    if (f.role !== "text") continue;
    const d = outBy(f.box, 0);
    if (d > 1) issues.push({ kind: "edge", a: f.name, value: Math.round(d) });
  }

  // ── 대비: 평면 글자 ──
  const u = Math.min(W, H) / 1080;
  for (const f of flat) {
    if (f.role !== "text" || f.l.kind !== "text") continue;
    const l = f.l;
    const cx = f.box.x + f.box.w / 2;
    const cy = f.box.y + f.box.h / 2;
    const under = colorUnder(layers, f.index, cx, cy);
    if (!under) continue;
    const inks = l.gradient ? [l.gradient.from, l.gradient.to] : [l.fill];
    const worst = Math.min(
      ...inks.map((ink) => {
        const p = parseColor(ink);
        if (!p) return 21;
        return contrast(toHex(over(p, under, p[3] * (l.opacity ?? 1))), toHex(under));
      }),
    );
    // 테두리 글자는 테두리가 받쳐 주므로 큰 글자 기준
    const bold = Number(l.fontWeight) >= 700;
    const need =
      l.fontSize >= 40 * u || (bold && l.fontSize >= 30 * u) || l.stroke
        ? LIMIT.textLarge
        : LIMIT.textSmall;
    if (worst < need) issues.push({ kind: "contrast", a: f.name, value: round(worst) });
  }
  // ── 대비: 입체 글자 (앞면 색 ↔ 그 자리 바탕) ──
  if (spec) {
    for (const s of solid) {
      if (s.it.kind !== "text") continue;
      const under = colorUnder(layers, layers.length, s.box.x + s.box.w / 2, s.box.y + s.box.h / 2);
      // 원판 위 숫자는 원판 색 위에 있다
      const disc = solid.find(
        (d) => d.it.kind === "disc" && d.role === s.role && inter(d.box, s.box) > area(s.box) * 0.5,
      );
      if (!disc && !under) continue;
      const bg = disc ? disc.it.color : toHex(under!);
      const k = contrast(s.it.color, bg);
      if (k < LIMIT.text3d) issues.push({ kind: "contrast", a: s.name, value: round(k) });
    }
  }

  const counts: Record<MeasureKind, number> = { overlap: 0, edge: 0, contrast: 0 };
  for (const i of issues) counts[i.kind] += 1;
  return { ok: issues.length === 0, issues, counts, boxes };
}

const round = (n: number) => Math.round(n * 100) / 100;

/** 관리자 화면에 보일 한 줄 */
export function measureLine(ms: Measure): string {
  if (ms.ok) return "통과";
  const k: [MeasureKind, string][] = [
    ["overlap", "겹침"],
    ["edge", "가장자리"],
    ["contrast", "대비"],
  ];
  return k
    .filter(([id]) => ms.counts[id])
    .map(([id, name]) => `${name} ${ms.counts[id]}`)
    .join(" · ");
}
export function issueText(i: MeasureIssue): string {
  if (i.kind === "overlap") return `겹침: ${i.a} ↔ ${i.b} (${Math.round(i.value * 100)}%)`;
  if (i.kind === "edge") return `가장자리: ${i.a} (${i.value}px 넘침)`;
  return `대비: ${i.a} (${i.value}:1)`;
}

/** 출고 검수(auto-banner/shipCheck.ts)가 문제 레이어를 찾고 바탕색을 읽을 때 쓴다 */
export { flatName, colorUnder };
