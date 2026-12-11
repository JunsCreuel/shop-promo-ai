import type { FontKey } from "../banner-editor/templates";

/**
 * 스타일 프리셋 (docs/design/design_prompt_guide_2026.pdf 4장·7장 기준).
 * 그림 모델은 배경·물체·질감만 만들고, 한글 문구·가격·전화는 편집 엔진이 그 위에 얹는다 (가이드 0장).
 * 이미지 프롬프트는 서버(lib/auto/imageGen.ts)에서만 완성한다. 여기에는 화면·배치 규칙과 프롬프트 뼈대만 둔다.
 */

export type StyleId =
  | "directors_cut"
  | "giant_object"
  | "reality_warp"
  | "opt_out_editorial"
  | "trend_pop"
  | "trend_sport"
  | "trend_clean"
  | "trend_retro"
  | "trend_premium"
  | "trend_soft"
  | "trend_clinic"
  | "trend_event";
export const STYLE_IDS: StyleId[] = [
  "directors_cut",
  "giant_object",
  "reality_warp",
  "opt_out_editorial",
  "trend_pop",
  "trend_sport",
  "trend_clean",
  "trend_retro",
  "trend_premium",
  "trend_soft",
  "trend_clinic",
  "trend_event",
];

/**
 * 트렌디 배치 (2026-10-23, 사용자가 보낸 요즘 배너 4장의 짜임새): 사진을 배경으로 깔지 않고 단색·그라데이션 판 위에
 * 초대형 글자 + 스티커 + 사진을 따로 놓는다 (compose.ts composeTrend).
 *   pop   = 단색 바탕 + 초대형 블랙 글자 + 별 터짐 스티커 (안경점·현수막형)
 *   sport = 위 사진 + 물결 경계 + 말랑한 큰 글자 할인 (헬스장형)
 *   clean = 밝은 바탕 + 블랙 굵은 카피 + 가격 알약 + 상품 사진 (카페형)
 *   retro = 바랜 종이 + 두 줄 테두리 + 굵은 명조 + 빨간 도장 + 차림표 (국밥·분식·노포·동네 카페, 2026-10-23)
 *   premium = 먹색 바탕 + 금색 하나 + 명조 제목 + 아치 사진 + 가는 선 가격 (오마카세·바·고급 식당·고급 관리샵, 2026-10-23)
 *   event = 짙은 바탕 + 기울인 띠 + 그라데이션·흰 테두리 큰 제목 + 누끼 + 흰 알약 체크 + 원형 배지 + 큰 전화 띠 (composeEvent.ts, 2026-10-26)
 */
export type TrendLayout =
  "pop" | "sport" | "clean" | "retro" | "premium" | "soft" | "clinic" | "event";
/** 트렌디 배치 기본 색 (조건 설정에서 색을 고르면 accent 만 바뀐다) */
export type TrendScheme = {
  bg: string;
  ink: string;
  sub: string;
  accent: string;
  onAccent: string;
};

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
  /** 사진에서 주인공만 오린 누끼를 같이 만든다 (트렌디 배치는 layout 으로 이미 만든다) */
  cutout?: boolean;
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
    scheme: {
      bg: "#121212",
      ink: "#ffffff",
      sub: "rgba(255,255,255,0.78)",
      accent: "#ff6a1f",
      onAccent: "#ffffff",
    },
    prompt:
      "A bold pop advertising shot for a {industry} featuring {subject}, clearly showing what this business offers. Centered and isolated on a seamless flat solid background in {palette}, crisp edges, punchy studio light, high contrast, playful and confident, lots of empty space around the subject.",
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
    scheme: {
      bg: "#2447e6",
      ink: "#ffffff",
      sub: "rgba(255,255,255,0.82)",
      accent: "#bfe4ff",
      onAccent: "#10215e",
    },
    prompt:
      "An energetic high-key promotional photo for a {industry} featuring {subject}, clearly showing what this business offers (its main service, product or activity in action). The main subject is a person or object of this business in action with its real tools (for a gym: a person lifting dumbbells), whole upper body or whole object visible and not cropped, in clear focus in front of a simple uncluttered backdrop so it can be cut out cleanly. Vivid saturated color, bright clean lighting, dynamic pose or angle, fresh trendy Korean campaign mood.",
    avoid:
      "decorative props unrelated to the business, dark mood, cluttered background, motion blur on faces",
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
    scheme: {
      bg: "#f6f4ef",
      ink: "#111111",
      sub: "#555555",
      accent: "#d9531e",
      onAccent: "#ffffff",
    },
    prompt:
      "A minimal modern product photograph for a {industry} featuring {subject}, clearly showing what this business offers (its signature product, menu item or service result). Centered on a seamless plain {palette} background, natural soft daylight, crisp texture detail, a small fresh splash or garnish for energy, clean empty space around the subject.",
    avoid: "props clutter, dark background, harsh shadows",
  },
  trend_retro: {
    id: "trend_retro",
    name: "레트로 노포",
    desc: "바랜 종이에 굵은 명조, 빨간 도장과 차림표",
    textArea: { portrait: "top", landscape: "left" },
    tone: "dark",
    titleFont: "serif",
    bodyFont: "serif",
    layout: "retro",
    scheme: {
      bg: "#f4ead3",
      ink: "#2b1d14",
      sub: "#6b5443",
      accent: "#c0392b",
      onAccent: "#fbf3e2",
    },
    prompt:
      "A nostalgic Korean film photograph for a long-running local {industry} featuring {subject}, clearly showing what this business really serves or does. Shot on 35mm film in the 1990s style: warm faded colors with a gentle {palette} cast, soft natural light, fine film grain, honest real textures (steam, worn wood, metal bowls, handwritten-feel surroundings), close and appetizing, the main subject whole and in clear focus.",
    avoid:
      "modern glossy look, neon, text or signage in the image, sepia-only monochrome, cluttered unrelated props",
  },
  trend_premium: {
    id: "trend_premium",
    name: "프리미엄 다크",
    desc: "먹색 바탕에 금색 선, 아치 사진과 넓은 여백",
    textArea: { portrait: "top", landscape: "left" },
    tone: "light",
    titleFont: "serif",
    bodyFont: "gothic",
    layout: "premium",
    scheme: {
      bg: "#0e0d0c",
      ink: "#f3ede2",
      sub: "rgba(243,237,226,0.66)",
      accent: "#c9a45c",
      onAccent: "#0e0d0c",
    },
    prompt:
      "A dark, moody premium photograph for a high-end {industry} featuring {subject}, clearly showing what this business really offers (its signature dish, drink, product or service moment). Low-key lighting with one warm directional spotlight, deep black background, rich real textures, subtle {palette} highlights, elegant magazine still life or interior, calm and luxurious, the main subject whole and in sharp focus with generous dark negative space.",
    avoid:
      "bright flat lighting, cluttered props, cheap or busy background, text or logos in the image, neon",
  },
  trend_soft: {
    id: "trend_soft",
    name: "말랑 파스텔",
    desc: "복숭아·라벤더 바탕에 둥근 글씨, 하트 스티커",
    textArea: { portrait: "top", landscape: "left" },
    tone: "dark",
    titleFont: "bubble",
    bodyFont: "suit",
    layout: "soft",
    scheme: {
      bg: "#ffe3ec",
      ink: "#3d2c4e",
      sub: "#7a6a8a",
      accent: "#ff5c8a",
      onAccent: "#ffffff",
    },
    prompt:
      "A soft, lovely pastel photograph for a cute {industry} featuring {subject}, clearly showing what this business really sells or does (its signature dessert, drink, product, pet service or treatment). Bright airy high-key light, dreamy creamy {palette} pastel tones, gentle soft shadows, rounded friendly shapes, clean simple pastel background, the main subject whole, centered and in crisp focus.",
    avoid:
      "dark or moody lighting, harsh contrast, cluttered props, neon, text or signage in the image",
  },
  trend_clinic: {
    id: "trend_clinic",
    name: "클리닉 클린",
    desc: "흰 바탕에 남색 고딕, 체크 목록과 가격표",
    textArea: { portrait: "top", landscape: "left" },
    tone: "dark",
    titleFont: "gothic",
    bodyFont: "gothic",
    layout: "clinic",
    scheme: {
      bg: "#eef4f8",
      ink: "#13294b",
      sub: "#5a6b82",
      accent: "#14a3a0",
      onAccent: "#ffffff",
    },
    prompt:
      "A clean, trustworthy professional photograph for a modern {industry} featuring {subject}, clearly showing the real service, space or result this business provides. Bright even daylight, white and light {palette} tones, spotless minimal interior or close-up of the professional care moment, calm and precise, high clarity, the main subject in sharp focus with tidy empty space.",
    avoid:
      "dramatic or moody lighting, clutter, warm vintage tones, medical gore, syringes or needles, text or signage in the image",
  },
  trend_event: {
    id: "trend_event",
    name: "프리미엄 이벤트",
    desc: "큰 그라데이션 제목, 체크 목록, 혜택 배지와 큰 전화 띠",
    textArea: { portrait: "top", landscape: "left" },
    tone: "light",
    titleFont: "heavy",
    bodyFont: "suit",
    layout: "event",
    scheme: {
      bg: "#16204a",
      ink: "#ffffff",
      sub: "rgba(255,255,255,0.8)",
      accent: "#ff7a1a",
      onAccent: "#ffffff",
    },
    prompt:
      "A polished commercial key visual for a {industry} promotion featuring {subject}, clearly showing what this business really offers (a person enjoying the service, the signature product or dish). The main subject alone, whole and in crisp focus, confident and vivid, lit with bright studio light and a subtle {palette} rim light, on a plain seamless background so it can be cut out cleanly. High-end advertising photography, rich color, clean edges.",
    avoid:
      "busy background, multiple separate subjects, cropped subject, text or logos in the image, dull flat lighting",
  },
};

/**
 * 인스타 카드뉴스 사진 (2026-10-23 사용자 레퍼런스: 같은 배경·같은 틀이 반복되는 시리즈).
 * 테마마다 세트에 한 장: 메모장·포토 엽서 = 모든 장에 까는 배경, 파스텔 프레임 = 누끼로 오릴 주인공.
 * card_photo = 내용 장에 따로 넣는 사진. 그리기는 card-news/themes/*.ts, 3:4 로 만든다.
 */
export type CardImageId = "card_note" | "card_pastel" | "card_scene" | "card_window" | "card_photo";
export const CARD_IMAGE_IDS: CardImageId[] = [
  "card_note",
  "card_pastel",
  "card_scene",
  "card_window",
  "card_photo",
];
const CARD_BASE = {
  textArea: { portrait: "top", landscape: "left" },
  tone: "dark",
  titleFont: "bubble",
  bodyFont: "gothic",
} as const;
export const CARD_IMAGE_PRESETS: Record<CardImageId, StylePreset> = {
  card_note: {
    ...CARD_BASE,
    id: "card_note" as StyleId,
    name: "꿀팁 메모장",
    desc: "부드러운 사진 배경 위 메모지",
    prompt:
      "A soft, airy lifestyle background photograph for a {industry} Instagram card news series, showing {subject} and a few real items of this business arranged only along the edges and corners of the frame, with a large calm empty area of plain warm wall or table in the middle for a text panel. Gentle natural window light with soft shadows, muted {palette} tones, cozy and clean, slightly out-of-focus edges.",
    avoid: "objects in the center, clutter, dark mood, text, people's faces in the center",
  },
  card_pastel: {
    ...CARD_BASE,
    id: "card_pastel" as StyleId,
    name: "파스텔 프레임",
    desc: "파스텔 단색에 주인공 누끼",
    cutout: true,
    prompt:
      "A cheerful, clean studio photograph of {subject} for a {industry} Instagram card news, the main subject alone and whole (not cropped), facing the camera, sharply in focus, standing in front of a plain seamless light {palette} background so it can be cut out cleanly. Bright soft light, friendly and cute mood.",
    avoid:
      "busy background, multiple separate subjects, cropped subject, motion blur, shadows on the background",
  },
  card_scene: {
    ...CARD_BASE,
    id: "card_scene" as StyleId,
    name: "포토 엽서",
    desc: "밝은 풍경 사진 배경에 체크리스트 카드",
    prompt:
      "A bright, sunny and cheerful scene photograph for a {industry} Instagram card news series, showing {subject} in a real place this business is about, with a wide open clean area (sky, wall or table) in the upper and middle part of the frame for a text card. Vivid fresh colors with {palette} accents, crisp daylight, happy holiday postcard mood.",
    avoid: "dark or gloomy light, clutter in the center, text, signage",
  },
  card_window: {
    ...CARD_BASE,
    id: "card_window" as StyleId,
    name: "브라우저 창",
    desc: "표지 주인공 누끼",
    cutout: true,
    prompt:
      "A clean, friendly studio photograph of {subject} for a {industry} Instagram guide card news, the main subject alone and whole (not cropped), sharply in focus, on a plain seamless white background so it can be cut out cleanly. Bright even light, crisp and modern, subtle {palette} accents.",
    avoid: "busy background, multiple separate subjects, cropped subject, dark mood, text",
  },
  card_photo: {
    ...CARD_BASE,
    id: "card_photo" as StyleId,
    name: "카드 사진",
    desc: "내용 장 사진",
    prompt:
      "A natural, appetizing and honest photograph for a {industry} Instagram card news slide, clearly showing {subject}, the main subject centered and whole, soft daylight, clean simple background, gentle {palette} tones, real textures.",
    avoid: "clutter, dark mood, text, extreme close-up that cuts the subject",
  },
};

/** 그림 비율: 세로형은 9:16, 가로형(현수막)은 21:9 로 만들고 크기에 맞게 잘라 쓴다 */
export type Orientation = "portrait" | "landscape";
export function orientationOf(w: number, h: number): Orientation {
  return w / h > 1.6 ? "landscape" : "portrait";
}
