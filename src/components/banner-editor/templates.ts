/**
 * 배너 편집기 템플릿·크기.
 * - 템플릿은 세로형(1080×1527, A 용지 비율)과 가로형(3600×1080, 현수막 3000×900 비율) 두 가지 배치를 가진다.
 * - 고른 크기에 맞게 layoutFor() 가 위치·크기를 맞춘다.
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
  return { id, group: "print", label, mm: { w, h }, dpi, width: Math.round((1080 * w) / short), height: Math.round((1080 * h) / short) };
}

export const BANNER_SIZES: BannerSize[] = [
  printSize("xbanner", "X배너 600×1800mm", 600, 1800, 150),
  printSize("banner3000", "현수막 3000×900mm", 3000, 900, 100),
  printSize("banner5000", "현수막 5000×900mm", 5000, 900, 100),
  printSize("a2", "포스터 A2 420×594mm", 420, 594, 300),
  printSize("a3", "포스터 A3 297×420mm", 297, 420, 300),
  printSize("a4", "A4 안내문 210×297mm", 210, 297, 300),
  printSize("pop", "테이블 POP A5 148×210mm", 148, 210, 300),
  { id: "sns", group: "online", label: "인스타 피드 1:1", mm: null, dpi: 0, width: 1080, height: 1080 },
  { id: "sns45", group: "online", label: "인스타 피드 4:5", mm: null, dpi: 0, width: 1080, height: 1350 },
  // 온라인 크기 (2026-11-20 P-031): 새 엔진으로만 만든다 (fullEngine FULL_SIZE_IDS)
  { id: "web", group: "online", label: "블로그·웹 배너 16:9", mm: null, dpi: 0, width: 1920, height: 1080 },
  { id: "story", group: "online", label: "스토리·세로 배너 9:16", mm: null, dpi: 0, width: 1080, height: 1920 },
];

/**
 * 원본 크기 판 (2026-11-19 손님 화면 "수정"): 새 홍보물 한 장을 나눠 편집기로 열 때 판 = 그림 원본 크기 그대로 (줄이거나 늘리지 않음).
 * 크기 이름 "px-가로x세로" 를 디자인에 저장하고, 편집기가 읽어 그 크기로 그리고 그 크기로 다운로드한다 (크기 고르기 목록에는 안 나옴).
 */
export function pxSizeId(w: number, h: number): string {
  return `px-${Math.round(w)}x${Math.round(h)}`;
}

/** 크기 이름 → 크기 (목록에 있는 것 또는 원본 크기 판). 모르면 null */
export function sizeById(id: string): BannerSize | null {
  const known = BANNER_SIZES.find((s) => s.id === id);
  if (known) return known;
  const m = /^px-(\d{3,4})x(\d{3,4})$/.exec(id);
  if (!m) return null;
  const w = Number(m[1]), h = Number(m[2]);
  if (w < 200 || h < 200 || w > 4096 || h > 4096) return null;
  return { id, group: "online", label: `원본 크기 ${w}×${h}`, mm: null, dpi: 0, width: w, height: h };
}

/** 처음 크기 줄 이름 (P-018 B7): "처음 크기 · 세로 3:4" */
export function originLabel(w: number, h: number): string {
  const shape = w === h ? "정사각" : h > w ? "세로" : "가로";
  const hit = ([[1, 1], [3, 4], [4, 3], [4, 5], [5, 4], [9, 16], [16, 9], [2, 3], [3, 2]] as const).find(([a, b]) => Math.abs(w / h - a / b) < 0.01);
  return `처음 크기 · ${shape} ${hit ? `${hit[0]}:${hit[1]}` : `${w}×${h}`}`;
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
export type Fill = string | { from: string; to: string; dir: "vertical" | "horizontal" | "diagonal" };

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
export type FontKey = "sans" | "serif" | "round" | "gothic" | "latin" | "heavy" | "bubble" | "display" | "suit" | "wanted" | "maru" | "neo" | "pen";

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
  heart: "M50 92 C20 70 0 52 0 30 C0 12 14 0 30 0 C40 0 47 6 50 14 C53 6 60 0 70 0 C86 0 100 12 100 30 C100 52 80 70 50 92 Z",
  wave: "M0 60 C17 40 33 40 50 60 C67 80 83 80 100 60 L100 100 L0 100 Z",
  blob: "M52 2 C76 0 98 18 98 46 C98 74 82 98 52 98 C22 98 2 80 2 52 C2 22 26 4 52 2 Z",
  // 트렌디 배너 스티커
  burst: "M50.0 0.0 L58.0 14.9 L71.7 5.0 L72.4 21.9 L89.1 18.8 L82.4 34.4 L98.7 38.9 L86.0 50.0 L98.7 61.1 L82.4 65.6 L89.1 81.2 L72.4 78.1 L71.7 95.0 L58.0 85.1 L50.0 100.0 L42.0 85.1 L28.3 95.0 L27.6 78.1 L10.9 81.2 L17.6 65.6 L1.3 61.1 L14.0 50.0 L1.3 38.9 L17.6 34.4 L10.9 18.8 L27.6 21.9 L28.3 5.0 L42.0 14.9 Z",
  asterisk: "M50.0 0.0 L57.0 37.9 L93.3 25.0 L64.0 50.0 L93.3 75.0 L57.0 62.1 L50.0 100.0 L43.0 62.1 L6.7 75.0 L36.0 50.0 L6.7 25.0 L43.0 37.9 Z",
  flame: "M52 0 C58 18 76 26 80 48 C84 70 70 92 50 100 C30 92 16 72 22 50 C26 36 36 30 38 18 C44 28 46 34 46 40 C52 30 54 16 52 0 Z",
  scallop: "M0 40 C8 10 17 10 25 40 C33 10 42 10 50 40 C58 10 67 10 75 40 C83 10 92 10 100 40 L100 100 L0 100 Z",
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
  savedFrame?: { x: number; y: number; width: number; height: number; cornerRadius?: number | number[]; rotation?: number; stroke?: string; strokeWidth?: number };
};

export type Layer = TextLayer | ShapeLayer | PathLayer | ImageLayer;

export type Layout = { w: number; h: number; layers: Layer[] };

export type BannerTemplate = {
  id: string;
  name: string;
  background: string;
  portrait: Layout;
  landscape: Layout;
};

// 짧게 쓰기 위한 도우미
const T = (id: string, text: string, x: number, y: number, width: number, fontSize: number, fontWeight: TextLayer["fontWeight"], fill: string, align: TextLayer["align"] = "center", extra: Partial<TextLayer> = {}): TextLayer => ({ id, kind: "text", text, x, y, width, fontSize, fontWeight, fill, align, ...extra });
const R = (id: string, x: number, y: number, width: number, height: number, fill: Fill, extra: Partial<ShapeLayer> = {}): ShapeLayer => ({ id, kind: "rect", x, y, width, height, fill, ...extra });
const E = (id: string, x: number, y: number, width: number, height: number, fill: Fill, extra: Partial<ShapeLayer> = {}): ShapeLayer => ({ id, kind: "ellipse", x, y, width, height, fill, ...extra });
const P = (id: string, shape: PathLayer["shape"], x: number, y: number, size: number, fill: string, extra: Partial<PathLayer> = {}): PathLayer => ({ id, kind: "path", shape, x, y, width: size, height: size, fill, ...extra });
const I = (id: string, x: number, y: number, width: number, height: number, extra: Partial<ImageLayer> = {}): ImageLayer => ({ id, kind: "image", src: null, x, y, width, height, ...extra });
const BG = (w: number, h: number, fill: Fill): ShapeLayer => R("bg", 0, 0, w, h, fill, { locked: true, stretch: true });

const PW = 1080, PH = 1527; // 세로형 기준
const LW = 3600, LH = 1080; // 가로형 기준

// ───────────────────────── 템플릿 ─────────────────────────

export const BANNER_TEMPLATES: BannerTemplate[] = [
  {
    id: "autumn",
    name: "시즌 이벤트",
    background: "#f6efe6",
    portrait: {
      w: PW, h: PH,
      layers: [
        BG(PW, PH, { from: "#f8f1e7", to: "#ead6bf", dir: "vertical" }),
        E("circle", 640, -200, 640, 640, "#e2c6a2", { opacity: 0.45 }),
        E("circle2", -160, 1180, 420, 420, "#d9b893", { opacity: 0.35 }),
        I("photo", 150, 150, 780, 640, { cornerRadius: [390, 390, 28, 28] }),
        P("leaf1", "leaf", 90, 660, 150, "#b07d52", { rotation: -35 }),
        P("leaf2", "leaf", 200, 700, 110, "#c99a6c", { rotation: -10 }),
        P("leaf3", "leaf", 860, 120, 120, "#b07d52", { rotation: 30 }),
        T("label", "AUTUMN EVENT", 90, 850, 900, 30, "500", "#8a5a35", "center", { letterSpacing: 10 }),
        T("title", "가을 맞이\n보습 집중 관리", 90, 905, 900, 84, "700", "#3d2a1d", "center", { lineHeight: 1.25 }),
        R("pill", 240, 1145, 600, 110, "#8a5a35", { cornerRadius: 55 }),
        T("benefit", "첫 방문 20% 할인", 240, 1175, 600, 48, "700", "#ffffff"),
        T("period", "10.1 — 10.31", 90, 1295, 900, 38, "500", "#6b5443"),
        T("shop", "우리 가게 이름", 90, 1410, 900, 30, "500", "#8a5a35", "center", { letterSpacing: 4 }),
      ],
    },
    landscape: {
      w: LW, h: LH,
      layers: [
        BG(LW, LH, { from: "#f8f1e7", to: "#ead6bf", dir: "horizontal" }),
        E("circle", 2900, -360, 1100, 1100, "#e2c6a2", { opacity: 0.45 }),
        I("photo", 180, 110, 900, 860, { cornerRadius: [450, 450, 28, 28] }),
        P("leaf1", "leaf", 90, 820, 180, "#b07d52", { rotation: -35 }),
        P("leaf2", "leaf", 1000, 90, 140, "#c99a6c", { rotation: 25 }),
        T("label", "AUTUMN EVENT", 1300, 190, 1500, 40, "500", "#8a5a35", "left", { letterSpacing: 12 }),
        T("title", "가을 맞이 보습 집중 관리", 1300, 270, 2100, 140, "700", "#3d2a1d", "left"),
        R("pill", 1300, 560, 1000, 160, "#8a5a35", { cornerRadius: 80 }),
        T("benefit", "첫 방문 20% 할인", 1300, 605, 1000, 72, "700", "#ffffff"),
        T("period", "10.1 — 10.31", 2400, 610, 900, 64, "500", "#6b5443", "left"),
        T("shop", "우리 가게 이름 · 네이버 예약", 1300, 850, 2000, 48, "500", "#8a5a35", "left", { letterSpacing: 4 }),
      ],
    },
  },
  {
    id: "open",
    name: "그랜드 오픈",
    background: "#1f3a32",
    portrait: {
      w: PW, h: PH,
      layers: [
        BG(PW, PH, { from: "#244539", to: "#16291f", dir: "vertical" }),
        R("frame", 40, 40, 1000, 1447, "rgba(0,0,0,0)", { stroke: "#c9a77c", strokeWidth: 3, locked: true, stretch: true }),
        P("sp1", "sparkle", 130, 150, 70, "#e3c99c"),
        P("sp2", "sparkle", 880, 260, 46, "#e3c99c"),
        P("sp3", "sparkle", 900, 1100, 80, "#c9a77c"),
        P("sp4", "sparkle", 150, 1180, 40, "#e3c99c"),
        T("label", "GRAND OPEN", 90, 210, 900, 40, "500", "#c9a77c", "center", { letterSpacing: 16 }),
        T("title", "새로운 관리실이\n문을 열었어요", 90, 290, 900, 86, "700", "#ffffff", "center", { lineHeight: 1.3 }),
        R("divider", 440, 560, 200, 3, "#c9a77c"),
        E("ring", 270, 620, 540, 540, "rgba(0,0,0,0)", { stroke: "#c9a77c", strokeWidth: 3 }),
        I("photo", 300, 650, 480, 480, { cornerRadius: 240 }),
        T("benefit", "오픈 기념 첫 방문 혜택을 준비했어요", 90, 1215, 900, 38, "300", "#e9dcc6"),
        T("shop", "우리 가게 이름", 90, 1290, 900, 52, "700", "#e3c99c"),
        T("contact", "동네 이름 · 네이버 예약", 90, 1375, 900, 30, "300", "#c9d6cf"),
      ],
    },
    landscape: {
      w: LW, h: LH,
      layers: [
        BG(LW, LH, { from: "#244539", to: "#16291f", dir: "horizontal" }),
        R("frame", 40, 40, 3520, 1000, "rgba(0,0,0,0)", { stroke: "#c9a77c", strokeWidth: 4, locked: true, stretch: true }),
        E("ring", 250, 110, 860, 860, "rgba(0,0,0,0)", { stroke: "#c9a77c", strokeWidth: 4 }),
        I("photo", 290, 150, 780, 780, { cornerRadius: 390 }),
        P("sp1", "sparkle", 1250, 160, 90, "#e3c99c"),
        P("sp2", "sparkle", 3300, 760, 110, "#c9a77c"),
        P("sp3", "sparkle", 3150, 180, 60, "#e3c99c"),
        T("label", "GRAND OPEN", 1400, 200, 1800, 56, "500", "#c9a77c", "left", { letterSpacing: 20 }),
        T("title", "새로운 관리실이 문을 열었어요", 1400, 300, 2100, 130, "700", "#ffffff", "left"),
        R("divider", 1400, 520, 260, 4, "#c9a77c"),
        T("benefit", "오픈 기념 첫 방문 혜택을 준비했어요", 1400, 580, 2000, 60, "300", "#e9dcc6", "left"),
        T("shop", "우리 가게 이름", 1400, 760, 2000, 84, "700", "#e3c99c", "left"),
        T("contact", "동네 이름 · 네이버 예약", 1400, 880, 2000, 48, "300", "#c9d6cf", "left"),
      ],
    },
  },
  {
    id: "price",
    name: "가격표",
    background: "#fbf8f4",
    portrait: {
      w: PW, h: PH,
      layers: [
        BG(PW, PH, "#fbf8f4"),
        I("photo", 0, 0, 1080, 460, { stretch: true }),
        R("card", 70, 380, 940, 1080, "#ffffff", { cornerRadius: 32 }),
        T("label", "PRICE LIST", 70, 450, 940, 30, "500", "#a0876b", "center", { letterSpacing: 12 }),
        T("title", "관리 메뉴 안내", 70, 500, 940, 70, "700", "#2b2520"),
        P("sp", "sparkle", 520, 610, 40, "#c9a77c"),
        ...[
          ["수분 진정 관리", "70,000원"],
          ["각질 정돈 관리", "60,000원"],
          ["데콜테·어깨 관리", "55,000원"],
          ["원데이 클래식 관리", "50,000원"],
          ["리프팅 집중 관리", "90,000원"],
        ].flatMap(([name, price], i) => [
          T(`m${i}`, name, 150, 700 + i * 120, 520, 42, "500", "#2b2520", "left"),
          T(`p${i}`, price, 610, 700 + i * 120, 320, 42, "700", "#8a6a48", "right"),
          R(`l${i}`, 150, 770 + i * 120, 780, 2, "#eee5da"),
        ]),
        T("note", "우리 가게 이름 · 네이버 예약", 70, 1380, 940, 30, "300", "#7a6a5c"),
      ],
    },
    landscape: {
      w: LW, h: LH,
      layers: [
        BG(LW, LH, "#fbf8f4"),
        I("photo", 0, 0, 1300, 1080, { stretch: true }),
        T("label", "PRICE LIST", 1450, 120, 1000, 44, "500", "#a0876b", "left", { letterSpacing: 14 }),
        T("title", "관리 메뉴 안내", 1450, 190, 2000, 110, "700", "#2b2520", "left"),
        ...[
          ["수분 진정 관리", "70,000원"],
          ["각질 정돈 관리", "60,000원"],
          ["데콜테·어깨 관리", "55,000원"],
          ["원데이 클래식 관리", "50,000원"],
        ].flatMap(([name, price], i) => {
          const col = i % 2, row = Math.floor(i / 2);
          const x = 1450 + col * 1050;
          const y = 420 + row * 200;
          return [
            T(`m${i}`, name, x, y, 650, 60, "500", "#2b2520", "left"),
            T(`p${i}`, price, x + 500, y, 450, 60, "700", "#8a6a48", "right"),
            R(`l${i}`, x, y + 100, 950, 3, "#eee5da"),
          ];
        }),
        T("note", "우리 가게 이름 · 네이버 예약", 1450, 900, 2000, 48, "300", "#7a6a5c", "left"),
      ],
    },
  },
  {
    id: "holiday",
    name: "휴무 공지",
    background: "#ffffff",
    portrait: {
      w: PW, h: PH,
      layers: [
        BG(PW, PH, "#ffffff"),
        E("moon", 620, -180, 620, 620, "#eaf1ee"),
        R("card", 90, 360, 900, 820, "#f3f7f5", { cornerRadius: 40 }),
        P("sp1", "sparkle", 150, 180, 60, "#2f5d50"),
        P("sp2", "sparkle", 880, 1240, 70, "#9cc3b4"),
        T("label", "NOTICE", 90, 200, 900, 34, "500", "#2f5d50", "center", { letterSpacing: 14 }),
        T("title", "추석 연휴 휴무 안내", 90, 250, 900, 64, "700", "#191f28"),
        T("date", "10.5\n— 10.8", 90, 470, 900, 150, "700", "#2f5d50", "center", { lineHeight: 1.1 }),
        T("body", "연휴 동안 쉬어 갑니다\n10월 9일부터 정상 영업해요", 90, 900, 900, 40, "500", "#4e5968", "center", { lineHeight: 1.6 }),
        T("shop", "우리 가게 이름", 90, 1340, 900, 36, "500", "#2f5d50"),
      ],
    },
    landscape: {
      w: LW, h: LH,
      layers: [
        BG(LW, LH, "#ffffff"),
        E("moon", 3000, -300, 900, 900, "#eaf1ee"),
        R("card", 120, 120, 1300, 840, "#f3f7f5", { cornerRadius: 48 }),
        T("date", "10.5 — 10.8", 120, 400, 1300, 170, "700", "#2f5d50"),
        P("sp1", "sparkle", 220, 200, 80, "#2f5d50"),
        T("label", "NOTICE", 1600, 200, 1600, 50, "500", "#2f5d50", "left", { letterSpacing: 18 }),
        T("title", "추석 연휴 휴무 안내", 1600, 290, 1900, 130, "700", "#191f28", "left"),
        T("body", "연휴 동안 쉬어 갑니다 · 10월 9일부터 정상 영업해요", 1600, 520, 1900, 60, "500", "#4e5968", "left"),
        T("shop", "우리 가게 이름", 1600, 820, 1900, 56, "500", "#2f5d50", "left"),
      ],
    },
  },
  {
    id: "welcome",
    name: "신규 고객",
    background: "#fde8ec",
    portrait: {
      w: PW, h: PH,
      layers: [
        BG(PW, PH, { from: "#fdeef1", to: "#f7d2db", dir: "diagonal" }),
        P("blob1", "blob", -140, -120, 560, "#ffffff", { opacity: 0.5 }),
        P("blob2", "blob", 700, 1120, 520, "#ffffff", { opacity: 0.45 }),
        I("photo", 130, 150, 820, 660, { cornerRadius: 40, stroke: "#ffffff", strokeWidth: 16 }),
        E("sticker", 760, 690, 230, 230, "#e85d75"),
        T("stickerText", "NEW\n20%", 760, 745, 230, 46, "700", "#ffffff", "center", { lineHeight: 1.15 }),
        P("heart", "heart", 120, 760, 90, "#e85d75", { rotation: -12 }),
        T("title", "처음 오신 분께\n드리는 선물", 90, 900, 900, 80, "700", "#5a2233", "center", { lineHeight: 1.28 }),
        T("body", "첫 방문 관리 20% 할인", 90, 1130, 900, 44, "500", "#8b3a50"),
        R("pill", 300, 1230, 480, 96, "#5a2233", { cornerRadius: 48 }),
        T("cta", "네이버에서 예약하기", 300, 1257, 480, 38, "500", "#ffffff"),
        T("shop", "우리 가게 이름", 90, 1400, 900, 32, "500", "#8b3a50"),
      ],
    },
    landscape: {
      w: LW, h: LH,
      layers: [
        BG(LW, LH, { from: "#fdeef1", to: "#f7d2db", dir: "horizontal" }),
        P("blob1", "blob", 3000, -200, 800, "#ffffff", { opacity: 0.5 }),
        I("photo", 140, 110, 1100, 860, { cornerRadius: 48, stroke: "#ffffff", strokeWidth: 18 }),
        E("sticker", 1080, 700, 300, 300, "#e85d75"),
        T("stickerText", "NEW\n20%", 1080, 770, 300, 60, "700", "#ffffff", "center", { lineHeight: 1.15 }),
        T("title", "처음 오신 분께 드리는 선물", 1550, 230, 1900, 130, "700", "#5a2233", "left"),
        T("body", "첫 방문 관리 20% 할인", 1550, 450, 1800, 72, "500", "#8b3a50", "left"),
        R("pill", 1550, 640, 820, 150, "#5a2233", { cornerRadius: 75 }),
        T("cta", "네이버에서 예약하기", 1550, 683, 820, 60, "500", "#ffffff"),
        T("shop", "우리 가게 이름", 2500, 683, 900, 60, "500", "#8b3a50", "left"),
      ],
    },
  },
  {
    id: "membership",
    name: "회원권",
    background: "#14161a",
    portrait: {
      w: PW, h: PH,
      layers: [
        BG(PW, PH, { from: "#1d2026", to: "#0f1013", dir: "vertical" }),
        I("photo", 0, 0, 1080, 560, { stretch: true, opacity: 0.85 }),
        R("shade", 0, 380, 1080, 180, { from: "rgba(20,22,26,0)", to: "#16181d", dir: "vertical" }, { stretch: true }),
        R("bar", 90, 640, 120, 6, { from: "#e7cf9f", to: "#b08a4f", dir: "horizontal" }),
        T("label", "MEMBERSHIP", 90, 680, 900, 34, "500", "#d9bd86", "left", { letterSpacing: 12 }),
        T("title", "관리 회원권\n특별 혜택", 90, 740, 900, 88, "700", "#ffffff", "left", { lineHeight: 1.25 }),
        ...["10회권 구매 시 1회 추가", "회원 전용 시즌 관리", "예약 우선 배정"].flatMap((t, i) => [
          P(`b${i}`, "sparkle", 95, 1010 + i * 90, 36, "#d9bd86"),
          T(`t${i}`, t, 150, 1012 + i * 90, 840, 40, "300", "#e5e8eb", "left"),
        ]),
        R("line", 90, 1330, 900, 1, "#3a3f47"),
        T("shop", "우리 가게 이름", 90, 1370, 600, 40, "700", "#d9bd86", "left"),
        T("contact", "네이버 예약", 590, 1375, 400, 32, "300", "#9aa1ab", "right"),
      ],
    },
    landscape: {
      w: LW, h: LH,
      layers: [
        BG(LW, LH, { from: "#1d2026", to: "#0f1013", dir: "horizontal" }),
        I("photo", 2300, 0, 1300, 1080, { stretch: true, opacity: 0.85 }),
        R("shade", 2100, 0, 400, 1080, { from: "#16181d", to: "rgba(20,22,26,0)", dir: "horizontal" }, { stretch: true }),
        R("bar", 160, 160, 160, 8, { from: "#e7cf9f", to: "#b08a4f", dir: "horizontal" }),
        T("label", "MEMBERSHIP", 160, 200, 1500, 48, "500", "#d9bd86", "left", { letterSpacing: 16 }),
        T("title", "관리 회원권 특별 혜택", 160, 280, 2100, 130, "700", "#ffffff", "left"),
        ...["10회권 구매 시 1회 추가", "회원 전용 시즌 관리", "예약 우선 배정"].flatMap((t, i) => [
          P(`b${i}`, "sparkle", 165, 520 + i * 110, 50, "#d9bd86"),
          T(`t${i}`, t, 250, 522 + i * 110, 1700, 56, "300", "#e5e8eb", "left"),
        ]),
        T("shop", "우리 가게 이름 · 네이버 예약", 160, 920, 2000, 56, "700", "#d9bd86", "left"),
      ],
    },
  },
];

/**
 * 템플릿을 고른 크기에 맞춘다.
 * - 가로로 많이 긴 크기(현수막)는 가로형, 나머지는 세로형 배치를 쓴다.
 * - 위치는 크기 비율대로 옮기되, 글자·도형 크기는 모양이 찌그러지지 않게 같은 비율(k)로 맞춘다.
 *   (stretch 요소만 가로·세로를 각각 늘림)
 */
export function layoutFor(template: BannerTemplate, size: BannerSize): Layer[] {
  return fitLayers(size.width / size.height > 1.6 ? template.landscape : template.portrait, size);
}

/** 한 배치를 다른 크기에 맞춘다 (가운데 기준 유지, 글자·모서리는 짧은 쪽 비율로) */
export function fitLayers(layout: Layout, size: BannerSize): Layer[] {
  const sx = size.width / layout.w;
  const sy = size.height / layout.h;
  const k = Math.min(sx, sy);
  return layout.layers.map((l) => {
    if (l.stretch) {
      return { ...l, x: Math.round(l.x * sx), y: Math.round(l.y * sy), width: Math.round(l.width * sx), height: Math.round((l as { height: number }).height * sy) } as Layer;
    }
    // 가로는 가운데 기준으로 옮겨서 가운데 정렬이 유지되게
    const w = Math.round(l.width * k);
    const cx = (l.x + l.width / 2) * sx;
    const moved = { ...l, x: Math.round(cx - w / 2), y: Math.round(l.y * sy), width: w };
    if (l.kind === "text") return { ...moved, fontSize: Math.round(l.fontSize * k), letterSpacing: l.letterSpacing ? l.letterSpacing * k : undefined } as Layer;
    const scaleR = (r: number | number[] | undefined) => (Array.isArray(r) ? r.map((v) => v * k) : r === undefined ? r : r * k);
    if (l.kind === "path") return { ...moved, height: Math.round(l.height * k) } as Layer;
    return { ...moved, height: Math.round(l.height * k), cornerRadius: scaleR(l.cornerRadius), strokeWidth: l.strokeWidth ? l.strokeWidth * k : undefined } as Layer;
  });
}

/**
 * 편집기 "크기 바꾸기" (자동 제작 시안·수정 화면 디자인).
 * 판(맨 아래 잠긴 원본 그림, id "plate")이 있는 디자인 = 수정 화면에서 나눈 한 장 → 판과 그 위 조각을 한 덩어리로
 * 같은 비율로 줄이거나 늘려 새 크기 안에 가운데 둔다. 남는 곳은 바탕색 (P-016, 2026-11-28 대표 제보: 예전엔 위치는 가로·세로 따로,
 * 크기는 짧은 쪽 비율로 옮겨 조각이 판 위에서 미끄러지고 제목이 판 밖으로 잘렸다).
 * 덩어리 = 지금 판의 자리·크기라서 여러 번 바꿔도 여백이 쌓이지 않고, A 계열끼리(같은 비율)는 배치가 그대로다.
 * 판이 없는 예전 시안(글자·도형으로 그린 것)은 템플릿과 같은 fitLayers.
 */
export function fitDraft(layout: Layout, size: BannerSize): Layer[] {
  const plate = layout.layers.find((l): l is ImageLayer => l.id === "plate" && l.kind === "image" && Boolean(l.locked));
  if (!plate) return fitLayers(layout, size);
  // 예전 크기의 여백 칠(edge-)은 버린다 — 새 크기에서 부르는 쪽이 marginRects 로 다시 칠한다
  layout = { ...layout, layers: layout.layers.filter((l) => !l.id.startsWith(EDGE_PREFIX)) };
  const pw = plate.width;
  const ph = plate.height;
  const s = Math.min(size.width / pw, size.height / ph);
  const ox = (size.width - pw * s) / 2 - plate.x * s;
  const oy = (size.height - ph * s) / 2 - plate.y * s;
  const scaleR = (r: number | number[] | undefined) => (Array.isArray(r) ? r.map((v) => v * s) : r === undefined ? r : r * s);
  return layout.layers.map((l) => {
    const moved = { ...l, x: Math.round(ox + l.x * s), y: Math.round(oy + l.y * s), width: Math.round(l.width * s) };
    if (l.kind === "text") return { ...moved, fontSize: Math.round(l.fontSize * s), letterSpacing: l.letterSpacing ? l.letterSpacing * s : undefined } as Layer;
    if (l.kind === "path") return { ...moved, height: Math.round(l.height * s) } as Layer;
    // 사진·도형: 모서리·테두리도 같은 비율
    return { ...moved, height: Math.round(l.height * s), cornerRadius: scaleR(l.cornerRadius), strokeWidth: l.strokeWidth ? l.strokeWidth * s : undefined } as Layer;
  });
}

/** 크기 바꾸기 여백 칠 레이어 id 머리 (판 뒤, 잠김) */
export const EDGE_PREFIX = "edge-";

/** 비율 차이 (0 = 같음). 3:4 ↔ A 계열·4:5 는 약 0.06, 3:4 ↔ 1:1·9:16 은 약 0.29, 16:9 는 약 0.86 */
export function ratioGap(a: { width: number; height: number }, b: { width: number; height: number }): number {
  return Math.abs(Math.log(a.width / a.height / (b.width / b.height)));
}

/**
 * 판 있는 디자인 크기 바꾸기 (P-016 2026-11-28 대표 승인 "추천대로"): 비율 차이가 이보다 작으면 판을 같은 비율로 넣고 여백을 가장자리 색으로 이어 칠하고,
 * 크거나 같으면 그 크기 줄을 "이 크기로 다시 그리기"(그림 1장)로 바꾼다.
 */
export const SMALL_RATIO_GAP = 0.15;

/** 판 둘레의 여백 두 칸 (위·아래 또는 왼쪽·오른쪽). 여백이 없으면 빈 목록. a = 위/왼쪽, b = 아래/오른쪽 */
export function marginRects(plate: { x: number; y: number; width: number; height: number }, size: { width: number; height: number }): { id: string; side: "top" | "bottom" | "left" | "right"; x: number; y: number; width: number; height: number }[] {
  const top = plate.y;
  const bottom = size.height - (plate.y + plate.height);
  const left = plate.x;
  const right = size.width - (plate.x + plate.width);
  if (top >= 1 || bottom >= 1) {
    return [
      { id: `${EDGE_PREFIX}a`, side: "top" as const, x: 0, y: 0, width: size.width, height: Math.max(0, Math.ceil(top) + 1) },
      { id: `${EDGE_PREFIX}b`, side: "bottom" as const, x: 0, y: Math.floor(plate.y + plate.height) - 1, width: size.width, height: Math.max(0, Math.ceil(bottom) + 1) },
    ].filter((r) => r.height > 1);
  }
  if (left >= 1 || right >= 1) {
    return [
      { id: `${EDGE_PREFIX}a`, side: "left" as const, x: 0, y: 0, width: Math.max(0, Math.ceil(left) + 1), height: size.height },
      { id: `${EDGE_PREFIX}b`, side: "right" as const, x: Math.floor(plate.x + plate.width) - 1, y: 0, width: Math.max(0, Math.ceil(right) + 1), height: size.height },
    ].filter((r) => r.width > 1);
  }
  return [];
}
