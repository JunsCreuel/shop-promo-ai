/**
 * 배너 크기 · 층(레이어) 모양. 예전 엔진 시안과 저장된 디자인을 그릴 때 쓴다.
 */

// ───────────────────────── 크기 ─────────────────────────

/**
 * 배너 크기.
 * - 화면 작업 단위(width/height)는 "짧은 쪽 = 1080" 으로 맞춘 디자인 픽셀이다.
 * - 인쇄용은 실제 mm 크기와 목표 해상도(dpi)를 가진다. 내려받을 때 이 크기로 뽑는다.
 */
export type BannerSize = {
  id: string;
  group: "print" | "online";
  label: string;
  /** 실제 크기 (mm). 온라인용은 null */
  mm: { w: number; h: number } | null;
  /** 목표 해상도. 브라우저 한계를 넘으면 자동으로 낮춘다 */
  dpi: number;
  width: number;
  height: number;
};

function printSize(id: string, label: string, w: number, h: number, dpi: number): BannerSize {
  const short = Math.min(w, h);
  return {
    id,
    group: "print",
    label,
    mm: { w, h },
    dpi,
    width: Math.round((1080 * w) / short),
    height: Math.round((1080 * h) / short),
  };
}

export const BANNER_SIZES: BannerSize[] = [
  printSize("xbanner", "X배너 600×1800mm", 600, 1800, 150),
  printSize("banner3000", "현수막 3000×900mm", 3000, 900, 100),
  printSize("banner5000", "현수막 5000×900mm", 5000, 900, 100),
  printSize("a2", "포스터 A2 420×594mm", 420, 594, 300),
  printSize("a3", "포스터 A3 297×420mm", 297, 420, 300),
  printSize("a4", "A4 안내문 210×297mm", 210, 297, 300),
  printSize("pop", "테이블 POP A5 148×210mm", 148, 210, 300),
  {
    id: "sns",
    group: "online",
    label: "인스타 피드 1:1",
    mm: null,
    dpi: 0,
    width: 1080,
    height: 1080,
  },
  {
    id: "sns45",
    group: "online",
    label: "인스타 피드 4:5",
    mm: null,
    dpi: 0,
    width: 1080,
    height: 1350,
  },
  // 온라인 크기 (2026-11-20 P-031): 새 엔진으로만 만든다 (fullEngine FULL_SIZE_IDS)
  {
    id: "web",
    group: "online",
    label: "블로그·웹 배너 16:9",
    mm: null,
    dpi: 0,
    width: 1920,
    height: 1080,
  },
  {
    id: "story",
    group: "online",
    label: "스토리·세로 배너 9:16",
    mm: null,
    dpi: 0,
    width: 1080,
    height: 1920,
  },
];

/** 크기 이름 → 크기 (목록에 있는 것 또는 원본 크기 판). 모르면 null */
export function sizeById(id: string): BannerSize | null {
  const known = BANNER_SIZES.find((s) => s.id === id);
  if (known) return known;
  const m = /^px-(\d{3,4})x(\d{3,4})$/.exec(id);
  if (!m) return null;
  const w = Number(m[1]),
    h = Number(m[2]);
  if (w < 200 || h < 200 || w > 4096 || h > 4096) return null;
  return {
    id,
    group: "online",
    label: `원본 크기 ${w}×${h}`,
    mm: null,
    dpi: 0,
    width: w,
    height: h,
  };
}

/** 브라우저가 한 번에 만들 수 있는 이미지 크기 한계 (약 1,600만 화소, 휴대폰 사파리 기준) */
const MAX_PIXELS = 16_000_000;

/** 내려받을 실제 픽셀 크기와 그때의 dpi */
export function exportPixels(size: BannerSize): { w: number; h: number; dpi: number } {
  if (!size.mm) return { w: size.width, h: size.height, dpi: 0 };
  const px = (mm: number, dpi: number) => Math.round((mm / 25.4) * dpi);
  let dpi = size.dpi;
  const area = px(size.mm.w, dpi) * px(size.mm.h, dpi);
  if (area > MAX_PIXELS) dpi = Math.floor(dpi * Math.sqrt(MAX_PIXELS / area));
  return { w: px(size.mm.w, dpi), h: px(size.mm.h, dpi), dpi };
}

/** 화면용 크기: 긴 변 2000px 까지 (화면용 저장 화질, 인쇄 dpi 아님) */
export const SCREEN_MAX = 2000;
export function screenPixels(size: BannerSize): { w: number; h: number; dpi: number } {
  const k = Math.min(1, SCREEN_MAX / Math.max(size.width, size.height));
  return { w: Math.round(size.width * k), h: Math.round(size.height * k), dpi: 0 };
}

// ───────────────────────── 레이어 ─────────────────────────

/** 단색 또는 그라데이션 */
export type Fill =
  string | { from: string; to: string; dir: "vertical" | "horizontal" | "diagonal" };

type Base = {
  id: string;
  x: number;
  y: number;
  rotation?: number;
  opacity?: number;
  /** 배경처럼 끌어서 옮기지 않는 요소 (색은 바꿀 수 있음) */
  locked?: boolean;
  /** 크기에 맞춰 가로·세로를 늘리는 요소 (배경 판 등) */
  stretch?: boolean;
  /** 그림자 (카드뉴스 종이 판·테두리 글자 등). 진한 색 + 큰 blur·x/y 0 이면 빛 번짐(글로우) */
  shadow?: { color: string; blur: number; x?: number; y?: number };
  /** 정보 부품(parts.ts) 묶음 이름. 같은 묶음은 편집기에서 함께 움직인다 */
  group?: string;
};

/**
 * 배너 글꼴: sans = G마켓 산스, serif = 본명조(Noto Serif KR), round = 고운돋움,
 * gothic = Pretendard (정보형 배너 본문·숫자), latin = Cormorant Garamond (영문 머리글·이탤릭)
 * 트렌디 배너용 임팩트 글꼴: heavy = 블랙한산스, bubble = 주아(말랑한), display = 도현(각진 큰 숫자)
 * 트렌디 배너 본문: suit = SUIT, wanted = 원티드 산스 (gothic = Pretendard 와 함께 요즘 많이 쓰는 고딕, 모두 OFL)
 */
export type FontKey =
  | "sans"
  | "serif"
  | "round"
  | "gothic"
  | "latin"
  | "heavy"
  | "bubble"
  | "display"
  | "suit"
  | "wanted"
  | "maru"
  | "neo"
  | "pen";

export type TextLayer = Base & {
  kind: "text";
  text: string;
  /** 없으면 sans */
  font?: FontKey;
  width: number;
  fontSize: number;
  fontWeight: "300" | "400" | "500" | "600" | "700" | "800";
  fill: string;
  align: "left" | "center" | "right";
  lineHeight?: number;
  letterSpacing?: number;
  italic?: boolean;
  /** 취소선·밑줄 */
  decoration?: "line-through" | "underline";
  /** 글자 테두리 (hollow 면 속을 비운 테두리 글씨) */
  stroke?: string;
  strokeWidth?: number;
  hollow?: boolean;
  /** 그라데이션 글자 (위→아래 또는 왼→오른). 있으면 fill 대신 쓴다 */
  gradient?: { from: string; to: string; dir?: "vertical" | "horizontal" };
  /** 수정 화면의 그림 글 조각에서 바꾼 글자 층 (P-025 ③): 처음 조각 id 와 그때 글 — "원래 글씨 모양으로 다시 그리기"가 바뀐 줄을 찾는다 */
  from?: { piece: string; text: string };
};

export type ShapeLayer = Base & {
  kind: "rect" | "ellipse";
  width: number;
  height: number;
  fill: Fill;
  /** 네 모서리 둥글기 [왼위, 오른위, 오른아래, 왼아래] 또는 하나 */
  cornerRadius?: number | number[];
  stroke?: string;
  strokeWidth?: number;
  /** 점선 테두리 [선, 빈칸] */
  dash?: number[];
};

export const SHAPES = {
  leaf: "M50 0 C82 18 98 58 50 100 C2 58 18 18 50 0 Z",
  sparkle: "M50 0 C54 36 64 46 100 50 C64 54 54 64 50 100 C46 64 36 54 0 50 C36 46 46 36 50 0 Z",
  heart:
    "M50 92 C20 70 0 52 0 30 C0 12 14 0 30 0 C40 0 47 6 50 14 C53 6 60 0 70 0 C86 0 100 12 100 30 C100 52 80 70 50 92 Z",
  wave: "M0 60 C17 40 33 40 50 60 C67 80 83 80 100 60 L100 100 L0 100 Z",
  blob: "M52 2 C76 0 98 18 98 46 C98 74 82 98 52 98 C22 98 2 80 2 52 C2 22 26 4 52 2 Z",
  // 트렌디 배너 스티커
  burst:
    "M50.0 0.0 L58.0 14.9 L71.7 5.0 L72.4 21.9 L89.1 18.8 L82.4 34.4 L98.7 38.9 L86.0 50.0 L98.7 61.1 L82.4 65.6 L89.1 81.2 L72.4 78.1 L71.7 95.0 L58.0 85.1 L50.0 100.0 L42.0 85.1 L28.3 95.0 L27.6 78.1 L10.9 81.2 L17.6 65.6 L1.3 61.1 L14.0 50.0 L1.3 38.9 L17.6 34.4 L10.9 18.8 L27.6 21.9 L28.3 5.0 L42.0 14.9 Z",
  asterisk:
    "M50.0 0.0 L57.0 37.9 L93.3 25.0 L64.0 50.0 L93.3 75.0 L57.0 62.1 L50.0 100.0 L43.0 62.1 L6.7 75.0 L36.0 50.0 L6.7 25.0 L43.0 37.9 Z",
  flame:
    "M52 0 C58 18 76 26 80 48 C84 70 70 92 50 100 C30 92 16 72 22 50 C26 36 36 30 38 18 C44 28 46 34 46 40 C52 30 54 16 52 0 Z",
  scallop:
    "M0 40 C8 10 17 10 25 40 C33 10 42 10 50 40 C58 10 67 10 75 40 C83 10 92 10 100 40 L100 100 L0 100 Z",
  // 카드뉴스 스티커·아이콘
  star: "M50.0 4.0 L61.8 35.8 L95.7 37.2 L69.0 58.2 L78.2 90.8 L50.0 72.0 L21.8 90.8 L31.0 58.2 L4.3 37.2 L38.2 35.8 Z",
  paw: "M28 72 A22 18 0 1 0 72 72 A22 18 0 1 0 28 72 Z M13 42 A9 11 0 1 0 31 42 A9 11 0 1 0 13 42 Z M30 22 A10 12 0 1 0 50 22 A10 12 0 1 0 30 22 Z M50 22 A10 12 0 1 0 70 22 A10 12 0 1 0 50 22 Z M69 42 A9 11 0 1 0 87 42 A9 11 0 1 0 69 42 Z",
  check: "M8 52 L24 36 L42 54 L78 14 L94 30 L42 86 Z",
  bulb: "M50 4 C70 4 84 18 84 36 C84 50 76 58 68 66 L66 74 L34 74 L32 66 C24 58 16 50 16 36 C16 18 30 4 50 4 Z M34 80 L66 80 L66 88 L34 88 Z M40 92 L60 92 L58 98 L42 98 Z",
  pin: "M50 2 C68 2 82 16 82 34 C82 58 50 98 50 98 C50 98 18 58 18 34 C18 16 32 2 50 2 Z",
  cursor: "M14 4 L14 82 L34 64 L48 96 L62 90 L48 58 L76 58 Z",
  tri: "M2 6 L98 6 L50 94 Z",
} as const;

/** 장식 무늬 (100×100 상자 기준 SVG 경로) */
export type PathLayer = Base & {
  kind: "path";
  shape: keyof typeof SHAPES;
  width: number;
  height: number;
  fill: string;
};

/** 사진 (src 가 없으면 "사진 넣기" 자리) */
export type ImageLayer = Base & {
  kind: "image";
  src: string | null;
  width: number;
  height: number;
  cornerRadius?: number | number[];
  stroke?: string;
  strokeWidth?: number;
  /** 틀 안에서 사진 확대 (1 = 꽉 차게) */
  zoom?: number;
  /** 틀 안에서 보여 줄 위치 (0~1, 0.5 = 가운데) */
  focusX?: number;
  focusY?: number;
  /** "배경 전체로" 바꾸기 전의 틀 (되돌리기용) */
  savedFrame?: {
    x: number;
    y: number;
    width: number;
    height: number;
    cornerRadius?: number | number[];
    rotation?: number;
    stroke?: string;
    strokeWidth?: number;
  };
};

export type Layer = TextLayer | ShapeLayer | PathLayer | ImageLayer;

export type Layout = { w: number; h: number; layers: Layer[] };
