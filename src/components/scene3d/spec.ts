import type { BannerSize } from "../banner-editor/templates";
import type { Content } from "../auto-banner/copy";
import type { LayoutPlan } from "../auto-banner/layoutPlan";

/**
 * 3D 디자인 배너의 장면 설계 (2026-11-11 사용자 결정: "기존 디자인 말고 우리 사이트는 3D 디자인 배너 느낌으로").
 * 사진 AI 를 쓰지 않는다. 제목·혜택 숫자를 입체 글자로 세우고, 업종 소품과 작은 장식을 띄운 장면을 손님 브라우저가 직접 그린다 (render.ts).
 * 이 파일은 "무엇을 어디에 둘지"만 정한다 (three 를 부르지 않는 순수 계산이라 서버·테스트에서도 쓴다).
 * 가격·전화 같은 정보 글자는 평면 레이어(composeFree 장면 모드)라 정확하고, 편집기에서 그대로 고친다.
 * 좌표: 화면 픽셀 → 세계 좌표 (SCENE_UNIT 픽셀 = 1칸, 가운데가 원점, 위가 +y).
 */

export type Box = { x: number; y: number; w: number; h: number };
export type SceneZones = { label: Box; title: Box; chip: Box; hero: Box; info: Box };
export const SCENE_UNIT = 180;

export type Mat = "clay" | "gloss" | "metal" | "satin" | "ink";
/**
 * 3D 제목 글꼴. 기본은 bagel(Bagel Fat One, 둥글고 또렷한 굵은 글꼴, 2026-11-11 사용자 선택:
 * "도형을 텍스트화한 느낌이라 고급진 느낌이 없다" → "선명한데 둥근"). 나머지는 결과 화면 "제목 글꼴"에서 고른다.
 */
export type SceneFont = "bagel" | "heavy" | "bubble" | "display";
export const SCENE_FONTS: SceneFont[] = ["bagel", "heavy", "bubble", "display"];
export const SCENE_FONT_LABELS: Record<SceneFont, string> = {
  bagel: "동글동글",
  heavy: "블랙 굵은",
  bubble: "말랑한",
  display: "각진 숫자",
};
/** 입체 두께 배율: 두꺼우면 블록을 쌓은 것처럼 보여서 얇게 (같은 날 사용자 지시) */
const DEPTH = 0.36;
export type PropKind =
  | "sphere"
  | "torus"
  | "capsule"
  | "spark"
  | "drop"
  | "heart"
  | "star"
  | "disc"
  | "pill"
  | "cross"
  | "jar"
  | "polish"
  | "comb"
  | "bowl"
  | "cup"
  | "pencil"
  | "gift"
  | "dumbbell";
type Rot = [number, number, number];
/** 장면에서 맡은 일 (재는 코드 measure.ts 가 겹침을 따질 때 씀): 입체 제목 · 주인공(숫자·소품·원판) · 둘레 장식 */
export type SceneRole = "title" | "hero" | "decor";
export type TextItem = {
  kind: "text";
  text: string;
  font: SceneFont;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  color: string;
  side: string;
  mat: Mat;
  depth: number;
  rot: Rot;
  role?: SceneRole;
};
export type PropItem = {
  kind: PropKind;
  x: number;
  y: number;
  z: number;
  s: number;
  t?: number;
  color: string;
  color2?: string;
  mat: Mat;
  rot?: Rot;
  role?: SceneRole;
};
export type SceneItem = TextItem | PropItem;
export type SceneSpec = {
  w: number;
  h: number;
  dark: boolean;
  shadow: string;
  shadowOpacity: number;
  rim: string | null;
  items: SceneItem[];
};

// ── 색 계산 ──
const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(/^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "808080", 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hex = (c: number[]) =>
  `#${c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
export const mix = (a: string, b: string, t: number) =>
  hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
export const shade = (a: string, k: number) => hex(rgb(a).map((v) => v * k));
export function lum(h: string): number {
  const ch = rgb(h).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** 강조색의 맞은편 색을 부드럽게 (작은 소품에 한두 개만 써서 화면이 한 색으로 뭉치지 않게) */
export function second(accent: string, dark: boolean): string {
  const [r, g, b] = rgb(accent).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  if (max !== min)
    h =
      max === r
        ? ((g - b) / (max - min)) % 6
        : max === g
          ? (b - r) / (max - min) + 2
          : (r - g) / (max - min) + 4;
  const hue = (((h * 60 + 170) % 360) + 360) % 360;
  const s = 0.62;
  const l = dark ? 0.72 : 0.66;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  const [r1, g1, b1] =
    hue < 60
      ? [c, x, 0]
      : hue < 120
        ? [x, c, 0]
        : hue < 180
          ? [0, c, x]
          : hue < 240
            ? [0, x, c]
            : hue < 300
              ? [x, 0, c]
              : [c, 0, x];
  return hex([(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255]);
}

/** 혜택에서 크게 세울 숫자 덩어리 (20%, 1+1 …) */
export function offerNumber(offer: string): { big: string; small: string } | null {
  // "11월 등록 고객"의 11 처럼 날짜·순서 숫자는 혜택 숫자가 아니다 (2026-11-12 사용자 시험에서 "11"이 배지로 나옴)
  const re = /\d+\s*\+\s*\d+|\d[\d,.]*\s*(%|만원|원|천원|회|개월)?/g;
  for (let m = re.exec(offer); m; m = re.exec(offer)) {
    const after = offer.slice(m.index + m[0].length).trimStart();
    if (
      !m[1] &&
      !m[0].includes("+") &&
      /^(월|일|시|분|년|층|호|명|위|번|차|주년|동|가)/.test(after)
    )
      continue;
    const big = m[0].replace(/\s+/g, "");
    if (big.length > 6) return null;
    return { big, small: offer.replace(m[0], " ").replace(/\s+/g, " ").trim().slice(0, 12) };
  }
  return null;
}

/** 아래 전화 띠 높이 (composeFree 와 같은 값) */
export function bandHeight(size: BannerSize): number {
  const u = Math.min(size.width, size.height) / 1080;
  return Math.min(size.height * (size.width / size.height > 1.6 ? 0.2 : 0.12), 300 * u);
}

/**
 * 화면을 다섯 칸으로 나눈다: 머리글 · 입체 제목 · 알약 한 줄(혜택 문장) · 입체 주인공(숫자·소품) · 정보(평면).
 * 세로 배너·포스터는 위에서 아래로, 정사각은 주인공을 오른쪽에, 가로 현수막은 제목 | 주인공 | 정보 세 단.
 */
export function sceneZones(size: BannerSize, bandH: number): SceneZones {
  const W = size.width;
  const H = size.height;
  const B = H - bandH;
  const pad = Math.min(W, H) * 0.07;
  if (W / H > 1.6) {
    const tw = W * 0.36;
    return {
      label: { x: pad, y: H * 0.07, w: tw, h: H * 0.05 },
      title: { x: pad, y: H * 0.15, w: tw, h: H * 0.4 },
      chip: { x: pad, y: H * 0.6, w: tw, h: H * 0.085 },
      hero: { x: W * 0.4, y: H * 0.06, w: W * 0.22, h: B - H * 0.1 },
      info: { x: W * 0.645, y: pad, w: W * 0.355 - pad, h: B - pad * 1.8 },
    };
  }
  if (H / W < 1.2) {
    return {
      label: { x: pad, y: H * 0.045, w: W - pad * 2, h: H * 0.03 },
      title: { x: pad, y: H * 0.095, w: W - pad * 2, h: H * 0.23 },
      chip: { x: pad, y: H * 0.345, w: W - pad * 2, h: H * 0.052 },
      hero: { x: W * 0.54, y: H * 0.42, w: W * 0.42, h: B - H * 0.42 - pad * 0.5 },
      info: { x: pad, y: H * 0.43, w: W * 0.5 - pad, h: B - H * 0.43 - pad * 0.8 },
    };
  }
  const tall = H / W >= 2;
  return tall
    ? {
        label: { x: pad, y: H * 0.027, w: W - pad * 2, h: H * 0.014 },
        title: { x: pad * 0.9, y: H * 0.062, w: W - pad * 1.8, h: H * 0.166 },
        chip: { x: pad, y: H * 0.243, w: W - pad * 2, h: H * 0.027 },
        hero: { x: pad * 0.6, y: H * 0.285, w: W - pad * 1.2, h: H * 0.245 },
        info: { x: pad, y: H * 0.558, w: W - pad * 2, h: B - H * 0.558 - pad * 0.9 },
      }
    : {
        label: { x: pad, y: H * 0.034, w: W - pad * 2, h: H * 0.022 },
        title: { x: pad, y: H * 0.075, w: W - pad * 2, h: H * 0.2 },
        chip: { x: pad, y: H * 0.292, w: W - pad * 2, h: H * 0.04 },
        hero: { x: pad, y: H * 0.345, w: W - pad * 2, h: H * 0.215 },
        info: { x: pad, y: H * 0.585, w: W - pad * 2, h: B - H * 0.585 - pad * 0.8 },
      };
}

/** 업종마다 주인공 소품 하나 (없는 업종은 선물 상자) */
const HERO_PROP: Record<string, PropKind> = {
  skin: "jar",
  nail: "polish",
  hair: "comb",
  food: "bowl",
  cafe: "cup",
  fitness: "dumbbell",
  clinic: "cross",
  academy: "pencil",
  store: "gift",
  etc: "gift",
};
/** 업종마다 둘레에 띄우는 작은 장식 */
const FLAVOR: Record<string, PropKind> = {
  skin: "drop",
  nail: "heart",
  hair: "heart",
  food: "spark",
  cafe: "heart",
  fitness: "capsule",
  clinic: "pill",
  academy: "star",
  store: "heart",
  etc: "star",
};

export type SceneOptions = {
  industry: string;
  variant: number;
  accent?: string | null;
  font?: SceneFont | null;
};

export function buildScene(
  plan: LayoutPlan,
  c: Content,
  size: BannerSize,
  o: SceneOptions,
): SceneSpec {
  const W = size.width;
  const H = size.height;
  const U = SCENE_UNIT;
  const z = sceneZones(size, bandHeight(size));
  const wx = (px: number) => (px - W / 2) / U;
  const wy = (py: number) => (H / 2 - py) / U;
  const ws = (px: number) => px / U;
  const stacked = W / H <= 1.6 && H / W >= 1.2;

  const dark = lum(plan.bg) < 0.4;
  const accent = o.accent ?? plan.accent;
  const ink = dark ? "#ffffff" : contrast(plan.ink, plan.bg) >= 4 ? plan.ink : "#2a1c16";
  const c2 = contrast(accent, plan.bg) >= 1.5 ? accent : ink;
  const side1 = dark
    ? mix("#ffffff", plan.bg, 0.38)
    : lum(ink) < 0.05
      ? mix(ink, "#ffffff", 0.22)
      : shade(ink, 0.62);
  // 원판 위 숫자: 흰 글자가 강조색 위에서 잘 안 보이면(노랑·연두) 짙은 글자로
  const onAccent =
    contrast("#ffffff", accent) >= 2.2 ? "#ffffff" : dark ? shade(plan.bg, 0.9) : ink;
  const metal = dark ? "#d5dbea" : "#f1b765";
  const pop = second(accent, dark);
  // 3D 제목은 늘 기본 글꼴로 시작한다 (분석의 titleFont 는 평면 배치용). 혜택 숫자도 같은 글꼴
  const font: SceneFont = o.font ?? "bagel";
  const items: SceneItem[] = [];

  // ── 입체 제목 (마지막 줄이 강조색) ──
  const lines = c.title
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
  const n = Math.max(1, lines.length);
  const rowH = z.title.h / n;
  lines.forEach((t, i) => {
    const last = i === n - 1;
    items.push({
      kind: "text",
      text: t,
      font,
      role: "title",
      x: wx(z.title.x + z.title.w / 2) + (i % 2 ? 0.05 : -0.05),
      y: wy(z.title.y + rowH * (i + 0.5)),
      z: last ? 0.5 : 0.4,
      w: ws(z.title.w) * (last && n > 1 ? 1 : 0.88),
      h: ws(rowH) * (n === 1 ? 0.6 : 0.8),
      color: last ? c2 : ink,
      side: last ? shade(c2, 0.68) : side1,
      mat: last ? "gloss" : "clay",
      depth: (last ? 0.38 : 0.34) * DEPTH,
      rot: [-0.14, 0.2, i % 2 ? -0.02 : 0.03],
    });
  });

  // ── 주인공: 혜택 숫자(원판 배지 또는 떠 있는 숫자) + 업종 소품 ──
  const num = c.offer ? offerNumber(c.offer) : null;
  const hx = wx(z.hero.x + z.hero.w / 2);
  const hy = wy(z.hero.y + z.hero.h / 2);
  const hw = ws(z.hero.w);
  const hh = ws(z.hero.h);
  // 주인공 소품·구도는 AI 가 설계도에서 골랐으면 그것을, 아니면 업종·시안 번호로
  const prop: PropKind = plan.hero ?? HERO_PROP[o.industry] ?? "gift";
  const mode =
    !num || plan.compose === "stage"
      ? "stage"
      : (plan.compose ?? (o.variant % 2 === 0 ? "badge" : "float"));
  if (num && mode === "badge") {
    const r = Math.min(hh * 0.5, hw * 0.36);
    items.push({
      role: "hero",
      kind: "disc",
      x: hx,
      y: hy,
      z: 0.15 * r,
      s: r * 2,
      t: 0.256 * r,
      color: accent,
      mat: "clay",
      rot: [Math.PI / 2 - 0.08, 0, 0],
    });
    items.push({
      role: "hero",
      kind: "text",
      text: num.big,
      font,
      x: hx + 0.01,
      y: hy + 0.03 * r,
      z: 0.28 * r + 0.03,
      w: 1.5 * r,
      h: 0.8 * r,
      color: onAccent,
      side: onAccent === "#ffffff" ? shade(accent, 0.62) : shade(accent, 0.42),
      mat: onAccent === "#ffffff" ? "clay" : "ink",
      depth: 0.55 * DEPTH,
      rot: [-0.1, -0.16, 0.04],
    });
    items.push({
      role: "hero",
      kind: prop,
      x: hx + 0.92 * r,
      y: hy - 0.82 * r,
      z: 0.28 * r + 0.8,
      s: r * 0.92,
      color: dark ? "#ffffff" : ink,
      color2: pop,
      mat: "gloss",
    });
    items.push({
      role: "hero",
      kind: "torus",
      x: hx + 0.94 * r,
      y: hy + 0.88 * r,
      z: 1.0,
      s: 0.66 * r,
      t: 0.047 * r,
      color: metal,
      mat: "metal",
      rot: [0.9, 0.5, 0.2],
    });
  } else if (num && mode === "float") {
    items.push({
      role: "hero",
      kind: "text",
      text: num.big,
      font,
      x: hx - 0.08 * hw,
      y: hy + 0.2 * hh,
      z: 2.0,
      w: 0.62 * hw,
      h: 0.42 * hh,
      color: ink,
      side: side1,
      mat: "clay",
      depth: 0.6 * DEPTH,
      rot: [-0.1, -0.2, 0.05],
    });
    items.push({
      role: "hero",
      kind: prop,
      x: hx + 0.12 * hw,
      y: hy - 0.16 * hh,
      z: 1.0,
      s: Math.min(hh * 0.72, hw * 0.62),
      color: c2,
      color2: dark ? "#ffffff" : pop,
      mat: "gloss",
    });
    items.push({
      role: "hero",
      kind: "torus",
      x: hx - 0.36 * hw,
      y: hy - 0.3 * hh,
      z: 1.2,
      s: hh * 0.3,
      t: hh * 0.03,
      color: c2,
      mat: "gloss",
      rot: [0.8, 0.5, 0.2],
    });
  } else {
    const r = Math.min(hh * 0.42, hw * 0.32);
    items.push({
      role: "hero",
      kind: "disc",
      x: hx,
      y: hy,
      z: 0.15 * r,
      s: r * 2,
      t: 0.22 * r,
      color: accent,
      mat: "clay",
      rot: [Math.PI / 2 - 0.08, 0, 0],
    });
    items.push({
      role: "hero",
      kind: prop,
      x: hx,
      y: hy + 0.04 * r,
      z: 0.26 * r + 0.9,
      s: r * 1.75,
      color: dark ? "#ffffff" : ink,
      color2: pop,
      mat: "gloss",
    });
    items.push({
      role: "hero",
      kind: "torus",
      x: hx + 0.98 * r,
      y: hy + 0.86 * r,
      z: 1.0,
      s: 0.62 * r,
      t: 0.045 * r,
      color: metal,
      mat: "metal",
      rot: [0.9, 0.5, 0.2],
    });
  }

  // ── 둘레 장식 (가장자리 여백에만, 글자 위에 올라가지 않게 작게) ──
  const L = wx(0);
  const R = wx(W);
  const tTop = wy(z.title.y);
  const tMid = wy(z.title.y + z.title.h / 2);
  const hTop = wy(z.hero.y);
  const hBot = wy(z.hero.y + z.hero.h);
  const flavor = FLAVOR[o.industry] ?? "star";
  const pearl = dark ? metal : "#ffffff";
  const add = (
    kind: PropKind,
    x: number,
    y: number,
    s: number,
    color: string,
    mat: Mat,
    rot?: Rot,
    zz = 0.8,
  ) => items.push({ kind, x, y, z: zz, s, color, color2: "#ffffff", mat, rot, role: "decor" });
  add(
    "spark",
    L + 0.7,
    tTop + 0.32,
    0.7,
    dark ? c2 : metal,
    dark ? "gloss" : "metal",
    [0, 0.3, 0.2],
    0.9,
  );
  add("sphere", R - 0.65, tTop + 0.22, 0.54, dark ? c2 : "#ffffff", "gloss", undefined, 0.9);
  add("sphere", L + 0.45, tMid - 0.15, 0.3, pearl, dark ? "metal" : "gloss");
  if (stacked) {
    add(flavor, L + 0.75, hTop + 0.2, 0.74, pop, "gloss", [0.1, 0, 0.35]);
    add(flavor, R - 0.55, hBot + 0.3, 0.46, pop, "gloss", [0.1, 0, -0.3], 0.7);
    add("sphere", L + 1.05, hBot + 0.18, 0.44, pearl, dark ? "metal" : "gloss", undefined, 0.9);
    add(
      flavor,
      L + 0.5,
      hy - hh * 0.22,
      0.34,
      mix(pop, "#ffffff", 0.35),
      "gloss",
      [0, 0, 0.2],
      0.9,
    );
    // 정보 칸 옆 장식은 세로 배너에서만, 화면 가장자리에 반쯤 걸치게 (정보 글자·카드를 가리지 않게)
    if (H / W >= 2) {
      add(
        flavor === "capsule" ? "capsule" : "sphere",
        R - 0.14,
        wy(z.info.y) - 0.9,
        0.34,
        flavor === "capsule" ? c2 : pop,
        "gloss",
        [0.2, 0, -0.6],
        0.7,
      );
      add(
        "sphere",
        L + 0.18,
        wy(z.info.y + z.info.h) + 0.02,
        0.3,
        "#ffffff",
        "gloss",
        undefined,
        0.6,
      );
    }
  } else {
    add(flavor, hx - hw * 0.5, hy + hh * 0.42, 0.6, pop, "gloss", [0.1, 0, 0.35]);
    add(flavor, hx + hw * 0.46, hy - hh * 0.46, 0.42, pop, "gloss", [0.1, 0, -0.3], 0.7);
  }

  return {
    w: W,
    h: H,
    dark,
    shadow: dark ? "#000000" : mix(shade(plan.bg, 0.5), shade(accent, 0.5), 0.4),
    shadowOpacity: dark ? 0.42 : 0.24,
    rim: dark ? accent : null,
    items,
  };
}
