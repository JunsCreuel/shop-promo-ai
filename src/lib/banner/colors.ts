/**
 * 배너 색 (순수 함수). 가게의 브랜드 색(brandColors)으로 바꾸고, 글씨가 잘 읽히게 대비를 맞춘다.
 *
 * - 브랜드 색이 없거나 "#RRGGBB" 모양이 아니면 서비스 기본색(차분한 초록 + 모래색)을 쓴다.
 * - 밝은 브랜드 색(예: 연분홍) 위에는 흰 글씨 대신 진한 글씨를 쓴다 (WCAG 대비 4.5:1 이상).
 */

export interface BannerPalette {
  /** 주 색 (혜택 상자, 강조) */
  primary: string;
  /** 주 색 위의 글씨 */
  onPrimary: string;
  /** 보조 색 (장식, 단추) */
  accent: string;
  /** 보조 색 위의 글씨 */
  onAccent: string;
  /** 바탕 */
  background: string;
  /** 바탕 위 큰 제목 글씨 (주 색을 진하게) */
  heading: string;
  /** 바탕 위 기본 글씨 */
  ink: string;
  /** 바탕 위 보조 글씨 */
  muted: string;
  /** 얇은 선 */
  line: string;
  /** 장식 동그라미 (아주 옅은 보조 색) */
  decoration: string;
}

/** 서비스 기본 색 (src/app/globals.css 의 brand-600 과 같은 계열) */
export const DEFAULT_BRAND = { primary: "#3A6757", accent: "#C8A97E" } as const;

const HEX = /^#[0-9a-fA-F]{6}$/;

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** 두 색을 섞는다. amount=0 이면 a, 1 이면 b */
export function mix(a: string, b: string, amount: number): string {
  const ca = toRgb(a);
  const cb = toRgb(b);
  return toHex([0, 1, 2].map((i) => ca[i] + (cb[i] - ca[i]) * amount) as Rgb);
}

/** 상대 밝기 (WCAG) */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 두 색의 대비 (1~21) */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const INK = "#1F2522";
const WHITE = "#FFFFFF";

/** 이 바탕 위에서 읽기 좋은 글씨 색 (흰색 또는 진한 색) */
export function readableOn(background: string): string {
  return contrastRatio(background, WHITE) >= contrastRatio(background, INK) ? WHITE : INK;
}

/** color 를 background 위에서 대비 minRatio 이상이 될 때까지 진하게 한다 (제목 글씨용) */
export function darkenUntilReadable(color: string, background: string, minRatio = 4.5): string {
  let current = color;
  for (let i = 0; i < 20 && contrastRatio(current, background) < minRatio; i++) {
    current = mix(current, INK, 0.15);
  }
  return current;
}

/** 브랜드 색 → 배너 색 묶음 */
export function bannerPalette(brand: { primary: string; accent: string } | null | undefined): BannerPalette {
  const primaryRaw = brand && HEX.test(brand.primary) ? brand.primary.toUpperCase() : DEFAULT_BRAND.primary;
  const accentRaw = brand && HEX.test(brand.accent) ? brand.accent.toUpperCase() : DEFAULT_BRAND.accent;
  // 바탕: 따뜻한 미색에 주 색을 아주 조금 섞는다
  const background = mix("#FAF7F2", primaryRaw, 0.04);
  return {
    primary: primaryRaw,
    onPrimary: readableOn(primaryRaw),
    accent: accentRaw,
    onAccent: readableOn(accentRaw),
    background,
    // 제목 글씨: 주 색과 보조 색 중 바탕에서 더 잘 보이는 색을 골라, 그래도 흐리면 진하게
    heading: darkenUntilReadable(
      contrastRatio(primaryRaw, background) >= contrastRatio(accentRaw, background) ? primaryRaw : accentRaw,
      background,
      7,
    ),
    ink: INK,
    muted: "#5B635F",
    line: mix(background, INK, 0.12),
    decoration: mix(background, accentRaw, 0.22),
  };
}
