/**
 * 템플릿 색 계산 (순수 함수).
 * 원장님이 고른 브랜드 색(shops.brandColors)이 너무 밝거나 어두워도 글자가 잘 읽히도록
 * 글자 대비(WCAG 4.5:1)를 맞춘 색을 따로 만든다.
 */

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR_PATTERN.test(value);
}

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b]
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`.toUpperCase();
}

/** 상대 밝기 (WCAG) */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 두 색의 대비 (1 ~ 21) */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** a 색을 b 색 쪽으로 t(0~1)만큼 섞기 */
export function mixColors(a: string, b: string, t: number): string {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  return rgbToHex([0, 1, 2].map((i) => ra[i] + (rb[i] - ra[i]) * t) as Rgb);
}

export const WHITE = "#FFFFFF";
export const DARK_INK = "#1F2522";

/** 이 바탕색 위에 올릴 글자색 (흰색 또는 짙은 색 중 더 잘 읽히는 쪽) */
export function readableTextOn(background: string): string {
  return contrastRatio(WHITE, background) >= contrastRatio(DARK_INK, background) ? WHITE : DARK_INK;
}

/**
 * color 를 background 위의 글자로 쓸 때 대비가 min 이상이 되도록 조금씩 어둡게(또는 밝게) 한다.
 * 이미 충분하면 그대로 돌려준다.
 */
export function ensureContrast(color: string, background: string, min = 4.5): string {
  if (contrastRatio(color, background) >= min) return color;
  const target = relativeLuminance(background) > 0.5 ? "#000000" : WHITE;
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixColors(color, target, step / 20);
    if (contrastRatio(candidate, background) >= min) return candidate;
  }
  return target;
}
