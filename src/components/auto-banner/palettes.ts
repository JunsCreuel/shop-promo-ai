import type { Fill, FontKey } from "../banner-editor/templates";
import type { Mood } from "./options";

/**
 * 분위기별 색·글꼴 묶음. 분위기 하나에 3가지씩 두고 시안마다 돌려 쓴다.
 * onAccent: 강조색 위 글자색
 */
export type Palette = {
  id: string;
  bg: Fill;
  surface: string;
  ink: string;
  sub: string;
  accent: string;
  onAccent: string;
  soft: string;
  decor: "leaf" | "sparkle" | "heart" | "blob" | "line" | "none";
  titleFont: FontKey;
  bodyFont: FontKey;
};

const p = (
  id: string,
  bg: Fill,
  surface: string,
  ink: string,
  sub: string,
  accent: string,
  onAccent: string,
  soft: string,
  decor: Palette["decor"],
  titleFont: FontKey,
  bodyFont: FontKey = "sans",
): Palette => ({
  id,
  bg,
  surface,
  ink,
  sub,
  accent,
  onAccent,
  soft,
  decor,
  titleFont,
  bodyFont,
});

export const PALETTES: Record<Mood, Palette[]> = {
  luxury: [
    p(
      "noir-gold",
      "#141414",
      "#1f1f1f",
      "#f3e9d8",
      "#b9ab92",
      "#c9a77c",
      "#141414",
      "#2a2620",
      "sparkle",
      "serif",
    ),
    p(
      "forest-gold",
      "#1d3a32",
      "#244539",
      "#f4ecdc",
      "#c8bfa9",
      "#d9bd86",
      "#1d3a32",
      "#2b4d42",
      "sparkle",
      "serif",
    ),
    p(
      "burgundy-cream",
      "#f6efe6",
      "#ffffff",
      "#4a1f2a",
      "#7d5a60",
      "#8b3a50",
      "#ffffff",
      "#ead9d3",
      "line",
      "serif",
    ),
  ],
  warm: [
    p(
      "beige-brown",
      { from: "#f8f1e7", to: "#ead6bf", dir: "vertical" },
      "#fffaf3",
      "#3d2a1d",
      "#6b5443",
      "#8a5a35",
      "#ffffff",
      "#e2c6a2",
      "leaf",
      "sans",
      "round",
    ),
    p(
      "terracotta",
      "#fbf3ec",
      "#ffffff",
      "#3f2418",
      "#7a5444",
      "#b85a32",
      "#ffffff",
      "#f1d9c8",
      "blob",
      "sans",
      "round",
    ),
    p(
      "honey",
      "#fff8e8",
      "#ffffff",
      "#3b2f1e",
      "#6f5d43",
      "#c98a1e",
      "#ffffff",
      "#f6e3b4",
      "leaf",
      "sans",
      "round",
    ),
  ],
  clean: [
    p(
      "white-navy",
      "#ffffff",
      "#f4f6f9",
      "#1b2433",
      "#5b6472",
      "#23395d",
      "#ffffff",
      "#eef1f5",
      "line",
      "sans",
    ),
    p(
      "mint-teal",
      "#f7faf9",
      "#ffffff",
      "#16302b",
      "#4f6660",
      "#2f7d6d",
      "#ffffff",
      "#e2efeb",
      "line",
      "sans",
    ),
    p(
      "white-orange",
      "#ffffff",
      "#fff6f0",
      "#222222",
      "#5e5e5e",
      "#c4501a",
      "#ffffff",
      "#fde6d6",
      "line",
      "sans",
    ),
  ],
  bright: [
    p(
      "pink",
      "#fdeef1",
      "#ffffff",
      "#5a2233",
      "#8b5a66",
      "#e0506b",
      "#ffffff",
      "#f7d2db",
      "heart",
      "sans",
      "round",
    ),
    p(
      "peach",
      "#fff3ec",
      "#ffffff",
      "#5b2c1c",
      "#8a5a48",
      "#e0703f",
      "#ffffff",
      "#fbd9c6",
      "blob",
      "sans",
      "round",
    ),
    p(
      "lilac",
      "#f4effa",
      "#ffffff",
      "#3a2b55",
      "#6c5f85",
      "#8565c4",
      "#ffffff",
      "#e4dbf3",
      "sparkle",
      "sans",
      "round",
    ),
  ],
  chic: [
    p(
      "mono-black",
      "#111111",
      "#1c1c1c",
      "#ffffff",
      "#a3a3a3",
      "#ffffff",
      "#111111",
      "#262626",
      "none",
      "serif",
    ),
    p(
      "mono-white",
      "#f5f5f3",
      "#ffffff",
      "#111111",
      "#6b6b6b",
      "#111111",
      "#ffffff",
      "#e6e6e3",
      "line",
      "serif",
    ),
    p(
      "charcoal-red",
      "#1c1c1e",
      "#2c2c2e",
      "#f2f2f2",
      "#9a9a9a",
      "#d23c3c",
      "#ffffff",
      "#2c2c2e",
      "none",
      "sans",
    ),
  ],
  natural: [
    p(
      "sage",
      "#eef1ea",
      "#f8faf5",
      "#2f3a2c",
      "#5e6b58",
      "#5f7a50",
      "#ffffff",
      "#dde5d4",
      "leaf",
      "serif",
    ),
    p(
      "olive-linen",
      "#f4f0e6",
      "#fbf9f3",
      "#34331f",
      "#66634a",
      "#6e6e33",
      "#ffffff",
      "#e6e0cc",
      "leaf",
      "serif",
    ),
    p(
      "stone",
      "#efebe5",
      "#f8f6f2",
      "#2e2a26",
      "#6a625a",
      "#7d6b5b",
      "#ffffff",
      "#ddd5cb",
      "blob",
      "sans",
      "round",
    ),
  ],
};

/** 밝기에 맞춰 강조색 위 글자색을 고른다 */
function readableOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.4 ? "#1a1a1a" : "#ffffff";
}

/** 원장님이 고른 색으로 강조색을 바꾼다 */
export function withAccent(pal: Palette, color: string | null): Palette {
  if (!color) return pal;
  return { ...pal, accent: color, onAccent: readableOn(color) };
}
