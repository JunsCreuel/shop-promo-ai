import type { FontKey } from "../banner-editor/templates";

/**
 * 스타일 프리셋 (docs/design/design_prompt_guide_2026.pdf 4장·7장 기준).
 * 그림 모델은 배경·물체·질감만 만들고, 한글 문구·가격·전화는 편집 엔진이 그 위에 얹는다 (가이드 0장).
 * 이미지 프롬프트는 서버(lib/auto/imageGen.ts)에서만 완성한다. 여기에는 화면·배치 규칙과 프롬프트 뼈대만 둔다.
 */

export type StyleId = "directors_cut" | "giant_object" | "reality_warp" | "opt_out_editorial" | "trend_pop" | "trend_sport" | "trend_glow" | "trend_clean";
export const STYLE_IDS: StyleId[] = ["directors_cut", "giant_object", "reality_warp", "opt_out_editorial", "trend_pop", "trend_sport", "trend_glow", "trend_clean"];

/**
 * 트렌디 배치 (2026-10-23, 사용자가 보낸 요즘 배너 4장의 짜임새): 사진을 배경으로 깔지 않고 단색·그라데이션 판 위에
 * 초대형 글자 + 스티커 + 사진을 따로 놓는다 (compose.ts composeTrend).
 *   pop   = 단색 바탕 + 초대형 블랙 글자 + 별 터짐 스티커 (안경점·현수막형)
 *   sport = 위 사진 + 물결 경계 + 말랑한 큰 글자 할인 (헬스장형)
 *   glow  = 어두운 그라데이션 + 빛나는 큰 숫자·제목 + 유리 카드 (학원형)
 *   clean = 밝은 바탕 + 블랙 굵은 카피 + 가격 알약 + 상품 사진 (카페형)
 */
export type TrendLayout = "pop" | "sport" | "glow" | "clean";
/** 트렌디 배치 기본 색 (조건 설정에서 색을 고르면 accent 만 바뀐다). bg2 가 있으면 위→아래 그라데이션 */
export type TrendScheme = { bg: string; bg2?: string; ink: string; sub: string; accent: string; onAccent: string };

export type TextArea = "top" | "bottom" | "left" | "right";

export type StylePreset = {
  id: StyleId;
  /** 화면 표시 이름 (가이드 7장) */
  name: string;
  /** 한 줄 설명 */
  desc: string;
  /** 글이 들어갈 자리 (그림 모델에 비워 달라고 함) */
  textArea: { portrait: TextArea; landscape: TextArea };
  /** 글자 색: light = 흰 글씨 + 어두운 덮개, dark = 진한 글씨 + 밝은 덮개 */
  tone: "light" | "dark";
  titleFont: FontKey;
  bodyFont: FontKey;
  /** 프롬프트 본문 (가이드 4장). {subject} {palette} {text_area} {industry} 를 서버가 채운다 */
  prompt: string;
  /** 실패 방지 (가이드 4장 각 항목) */
  avoid: string;
  /** 트렌디 배치 (없으면 사진을 배경 전체로 까는 기본 배치) */
  layout?: TrendLayout;
  scheme?: TrendScheme;
};

export const STYLE_PRESETS: Record<StyleId, StylePreset> = {
  directors_cut: {
    id: "directors_cut",
    name: "영화 속 한 장면",
    desc: "영화의 정지 화면처럼 빛과 그림자가 있는 장면",
    textArea: { portrait: "bottom", landscape: "left" },
    tone: "light",
    titleFont: "serif",
    bodyFont: "sans",
    prompt:
      "A cinematic still for a {industry} advertising campaign featuring {subject}. Wide-angle visual storytelling, dramatic natural lighting from a window, subtle film grain, deep shadows, atmospheric color grading in {palette} tones and visual tension. The image should feel like a paused scene from an independent film, with an implied story before and after the moment. Use asymmetrical framing and reserve calm, uncluttered title space on {text_area}.",
    avoid: "movie titles, credits, fake actor names, excessive lens flare",
  },
  giant_object: {
    id: "giant_object",
    name: "한눈에 꽂히는 제품",
    desc: "제품 하나를 크게 확대해 멀리서도 눈에 띄게",
    textArea: { portrait: "top", landscape: "left" },
    tone: "dark",
    titleFont: "sans",
    bodyFont: "sans",
    prompt:
      "An iconic object poster featuring an extreme close-up of {subject}. The object occupies 70 to 85 percent of the composition and extends beyond the canvas edges. Clean background in {palette} tones, dramatic crop, crisp material detail, strong silhouette and premium studio lighting. Minimal but visually overwhelming and readable from a long distance. Reserve one clean, empty area on {text_area} for campaign information.",
    avoid: "props, cropping off the defining shape of the product, brand marks",
  },
  reality_warp: {
    id: "reality_warp",
    name: "꿈같은 현실",
    desc: "현실 80% 속에 낯선 변형 하나",
    textArea: { portrait: "top", landscape: "right" },
    tone: "light",
    titleFont: "sans",
    bodyFont: "sans",
    prompt:
      "A surreal editorial advertising scene featuring {subject}, placed in an otherwise realistic calm interior of a {industry}. Introduce exactly one unexpected visual transformation: impossible scale, liquid fabric, floating objects or an unusual soft shadow. Keep 80 percent of the scene realistic and 20 percent uncanny. Cinematic lighting, sophisticated art direction in {palette} tones, subtle dreamlike atmosphere, high-end campaign photography and bold negative space on {text_area}.",
    avoid: "strange faces, distorted bodies, horror mood, more than one surreal element",
  },
  opt_out_editorial: {
    id: "opt_out_editorial",
    name: "조용한 고급스러움",
    desc: "여백과 사진 한 장으로 만드는 고급감",
    textArea: { portrait: "bottom", landscape: "right" },
    tone: "dark",
    titleFont: "serif",
    bodyFont: "sans",
    prompt:
      "A quiet luxury editorial campaign image for a {industry} featuring {subject}. Minimal composition, muted {palette} colors, generous negative space, subtle film grain, natural directional light and refined magazine art direction. Use one carefully cropped scene with understated geometric alignment. Calm, intelligent and timeless rather than corporate or sterile. Keep {text_area} softly lit and empty for typography.",
    avoid: "decorative clutter, flat low-contrast washed out look",
  },
  trend_pop: {
    id: "trend_pop",
    name: "임팩트 팝",
    desc: "단색 바탕에 초대형 글자와 스티커",
    textArea: { portrait: "top", landscape: "left" },
    tone: "light",
    titleFont: "heavy",
    bodyFont: "gothic",
    layout: "pop",
    scheme: { bg: "#121212", ink: "#ffffff", sub: "rgba(255,255,255,0.78)", accent: "#ff6a1f", onAccent: "#ffffff" },
    prompt:
      "A bold pop advertising product shot of {subject} for a {industry}, centered and isolated on a seamless flat solid background in {palette} tones, crisp edges, punchy studio light, high contrast, playful and confident, lots of empty space around the subject.",
    avoid: "busy background, multiple objects, gradients behind the subject",
  },
  trend_sport: {
    id: "trend_sport",
    name: "에너지 컬러",
    desc: "위 사진 + 물결 경계 + 말랑한 큰 글자",
    textArea: { portrait: "bottom", landscape: "right" },
    tone: "light",
    titleFont: "bubble",
    bodyFont: "suit",
    layout: "sport",
    scheme: { bg: "#2447e6", ink: "#ffffff", sub: "rgba(255,255,255,0.82)", accent: "#bfe4ff", onAccent: "#10215e" },
    prompt:
      "An energetic high-key promotional photo of {subject} for a {industry}, vivid saturated color, bright clean studio lighting, seamless plain light backdrop in {palette} tones, dynamic pose or angle, subject in the upper two thirds and slightly toward the camera, fresh trendy Korean youth campaign mood.",
    avoid: "dark mood, cluttered gym or store background, motion blur on faces",
  },
  trend_glow: {
    id: "trend_glow",
    name: "네온 글로우",
    desc: "어두운 바탕에 빛나는 큰 글자와 유리 카드",
    textArea: { portrait: "top", landscape: "left" },
    tone: "light",
    titleFont: "display",
    bodyFont: "wanted",
    layout: "glow",
    scheme: { bg: "#0c1411", bg2: "#06281b", ink: "#ffffff", sub: "rgba(255,255,255,0.72)", accent: "#3ef09a", onAccent: "#04140c" },
    prompt:
      "A glossy 3D render of one symbolic object representing {subject} for a {industry}, floating in the center against a deep dark background in {palette} tones, soft rim light and subtle neon glow, cinematic product render, clean dark empty space above and below.",
    avoid: "text, logos, multiple objects, bright background",
  },
  trend_clean: {
    id: "trend_clean",
    name: "모던 클린",
    desc: "밝은 바탕에 굵은 블랙 카피와 가격 알약",
    textArea: { portrait: "top", landscape: "left" },
    tone: "dark",
    titleFont: "heavy",
    bodyFont: "suit",
    layout: "clean",
    scheme: { bg: "#f6f4ef", ink: "#111111", sub: "#555555", accent: "#d9531e", onAccent: "#ffffff" },
    prompt:
      "A minimal modern product photograph of {subject} for a {industry}, centered on a seamless plain off-white background, natural soft daylight, crisp texture detail, a small fresh splash or garnish for energy, clean empty space around the subject.",
    avoid: "props clutter, dark background, harsh shadows",
  },
};

/** 그림 비율: 세로형은 9:16, 가로형(현수막)은 21:9 로 만들고 크기에 맞게 잘라 쓴다 */
export type Orientation = "portrait" | "landscape";
export function orientationOf(w: number, h: number): Orientation {
  return w / h > 1.6 ? "landscape" : "portrait";
}
