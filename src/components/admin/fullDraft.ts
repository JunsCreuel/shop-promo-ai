/**
 * 전체 렌더 시험의 밑그림 (2026-11-17 사용자 지시 "코드 배치 말고 우리도 렌더 형식으로 한번 가 보자").
 * 코드는 글자의 내용·자리·크기만 잡는 평평한 밑그림을 그리고, 이미지 AI 가 그 한 장 전체를 광고 이미지로 다시 그린다.
 * 정보는 일부러 적게: 머리글 · 큰 제목(두 줄까지) · 특징 두 줄 · 가격(정가는 가운데 줄) · 가게 이름. 가운데·오른쪽은 주인공 자리로 비워 둔다.
 * 순수 계산만 한다 (글자 너비는 measure 를 받음) — 화면(FullLab)이 캔버스에 그리고, 서버는 같은 글 목록으로 그림 속 글자를 대조한다.
 */

export type DraftInput = {
  shop: string;
  /** 작은 머리글 (선택) */
  label: string;
  /** 큰 제목. 줄바꿈으로 두 줄까지 */
  headline: string;
  /** 특징 (줄마다 하나, 두 줄까지) */
  points: string;
  /** 가격 (적은 그대로, 예: 21,900원) */
  price: string;
  /** 정가 (선택, 가운데 줄을 긋는다) */
  was: string;
};

/**
 * 3:4 = 포스터 (2026-11-19 손님 화면 연결: 포스터 A2 화면용은 3:4 로 그림).
 * 16:9 = 블로그·웹 배너(가로) · 9:16 = 스토리·세로 배너 (2026-11-20 P-031 온라인 크기).
 */
export const DRAFT_SIZES = {
  "1:1": { width: 1080, height: 1080 },
  "4:5": { width: 1080, height: 1350 },
  "3:4": { width: 1080, height: 1440 },
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
} as const;
export type DraftAspect = keyof typeof DRAFT_SIZES;

export type DraftPalette = {
  bg: string;
  ink: string;
  sub: string;
  accent: string;
  band: string;
  onBand: string;
};
export const DRAFT_PALETTES = {
  cream: {
    bg: "#f1e7d4",
    ink: "#2f3a22",
    sub: "#4c5a3a",
    accent: "#7a6a3a",
    band: "#26261f",
    onBand: "#ffffff",
  },
  sky: {
    bg: "#f4f8fd",
    ink: "#1f6fe0",
    sub: "#2b5fa8",
    accent: "#1f6fe0",
    band: "#1f6fe0",
    onBand: "#ffffff",
  },
  coral: {
    bg: "#ffe9de",
    ink: "#3a2018",
    sub: "#6b4334",
    accent: "#e8553a",
    band: "#3a2018",
    onBand: "#ffffff",
  },
  // 업종 예시용 (2026-11-17 콜라주 레퍼런스 8개). 머리글 알약은 흰 글자라 accent 는 짙게
  rose: {
    bg: "#fbecef",
    ink: "#b02a5b",
    sub: "#7c3550",
    accent: "#b02a5b",
    band: "#b02a5b",
    onBand: "#ffffff",
  },
  mocha: {
    bg: "#ede6de",
    ink: "#2a2522",
    sub: "#5a4d44",
    accent: "#8a6a52",
    band: "#2a2522",
    onBand: "#ffffff",
  },
  chicken: {
    bg: "#ffe9a8",
    ink: "#c8261a",
    sub: "#6e2a14",
    accent: "#c8261a",
    band: "#c8261a",
    onBand: "#ffffff",
  },
  sage: {
    bg: "#e6efe7",
    ink: "#2c5a47",
    sub: "#3d6655",
    accent: "#2c5a47",
    band: "#2c5a47",
    onBand: "#ffffff",
  },
  navy: {
    bg: "#eaf0fb",
    ink: "#1b2d6b",
    sub: "#33467e",
    accent: "#d9480f",
    band: "#1b2d6b",
    onBand: "#ffffff",
  },
  forest: {
    bg: "#f3efe6",
    ink: "#1f4d36",
    sub: "#3f5d4a",
    accent: "#b3261e",
    band: "#1f4d36",
    onBand: "#ffffff",
  },
  mint: {
    bg: "#e3f4f0",
    ink: "#17695b",
    sub: "#2b5a52",
    accent: "#e06a1b",
    band: "#17695b",
    onBand: "#ffffff",
  },
  berry: {
    bg: "#fdeceb",
    ink: "#c4243f",
    sub: "#7a2e3a",
    accent: "#c4243f",
    band: "#4a1f26",
    onBand: "#ffffff",
  },
} as const satisfies Record<string, DraftPalette>;
export type DraftPaletteId = keyof typeof DRAFT_PALETTES;

export const DRAFT_FONT =
  '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

export type Measure = (text: string, size: number, weight: number) => number;
export type DraftOp =
  | { kind: "rect"; x: number; y: number; w: number; h: number; color: string; radius?: number }
  | {
      kind: "text";
      text: string;
      x: number;
      y: number;
      size: number;
      weight: number;
      color: string;
      align: "left" | "right" | "center";
      strike?: boolean;
      outline?: { color: string; width: number };
    };

const lines = (t: string, max: number) =>
  t
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, max);

/** 밑그림에 들어가는 글 (서버가 그림 속 글자와 대조할 목록, 위에서 아래 순서) */
export function draftTexts(d: DraftInput): string[] {
  return [
    d.label.trim(),
    ...lines(d.headline, 2),
    ...lines(d.points, 6),
    d.was.trim(),
    d.price.trim(),
    d.shop.trim(),
  ].filter(Boolean);
}

/** 꼭 있어야 하는 칸 (없으면 그 칸 이름) */
export function draftMissing(d: DraftInput): string[] {
  const out: string[] = [];
  if (!d.shop.trim()) out.push("가게 이름");
  if (!lines(d.headline, 2).length) out.push("큰 제목");
  if (!d.price.trim()) out.push("가격");
  return out;
}

/**
 * 밑그림 배치 6가지 (2026-11-17 사용자 지시 "사진 위치가 거의 동일하게 정해져 있다, 5~6가지 여러 개 둬서 다양한 레퍼런스가 나오게").
 * 이미지 AI 는 밑그림의 글 자리를 거의 그대로 지키므로 다양함은 여기서 나온다. 주인공은 글이 없는 빈 자리에 그려진다.
 * 아래 가격 띠(띠 밖으로 튀어나온 판매가)는 여섯 가지 모두 같다.
 */
export const DRAFT_LAYOUTS = {
  left: "왼쪽 글 · 오른쪽 주인공",
  right: "오른쪽 글 · 왼쪽 주인공",
  center: "가운데 위 글 · 아래 주인공",
  heroTop: "위 주인공 · 아래 글",
  card: "배경 가득 주인공 · 흰 카드 글",
  split: "왼쪽 색 판 글 · 오른쪽 장면",
} as const;
export type DraftLayout = keyof typeof DRAFT_LAYOUTS;
export const DRAFT_LAYOUT_IDS = Object.keys(DRAFT_LAYOUTS) as DraftLayout[];

/** 사진 조건 (2026-11-18 사진이 AI 스럽다는 지적 → 조건 비교, C 스톡 사진은 사용자 "Pexels 는 필요 없겠다"로 뺌). 지시문은 서버 lib/auto/fullRender.ts */
/**
 * 디자인 기법 8가지 (2026-11-20 사용자가 준 기법 설명 묶음 promo-design-techniques, 원본 규칙 docs/design/techniques/):
 * 기법의 짜임 규칙만 지시문으로 옮긴다 — 설명 묶음의 예시 그림(상품·색·배치·문구)은 따라 하지 않는다 (사용자 지시).
 * 사용자 선택 A: 매거진 커버처럼 그림 AI 가 기법을 지켜 디자인과 문구를 통째로 그린다.
 */
export const TECH_LOOKS = [
  "arch",
  "halves",
  "bento",
  "sticker",
  "annotate",
  "duotone",
  "receipt",
  "pattern",
] as const;
/** 의료 업종군 기법 (2026-11-20 P-029 사용자 "병원·약국은 아예 다른 분야", 병원 레퍼런스 5장의 원리만 — consultant-notes 6장) */
export const MED_LOOKS = [
  "medgrid",
  "medchart",
  "mednotice",
  "medclean",
  "medmodel",
  "medface",
  "medframe",
  "medprofile",
] as const;
/**
 * 리서치 새 기법 (2026-11-22 밤샘 리서치 2-4-6 한상 다크·콜아웃 라벨 + 사용자 "레퍼런스를 하나하나 읽고 기법을 정리해서 포스터 디자인을 더 다양하게"):
 * 레퍼런스 213개에서 뽑은 기법 — 목록·근거 docs/design/reference-techniques.md, 그림 지시 lib/auto/referenceLooks.ts
 */
export const RESEARCH_LOOKS = [
  "darktable",
  "callout",
  "macro",
  "bodycrop",
  "triptych",
  "mono",
  "serif",
  "glyph",
  "brushv",
  "riso",
  "diner",
  "popcollage",
  "scrapbook",
  "datebig",
  "infopanel",
  "promohero",
  "promolist",
  "promoband",
  "estcard",
  "estface",
  "estprice",
  "eststill",
  "estcare",
  "estquiet",
] as const;
/**
 * 웹배너 디자인 틀 (P-027, 2026-12-01 대표 "보통 웹배너라 하면 이벤트, 온라인 사업자, 쇼핑몰 광고"): 16:9 전용, 업종 대신 이벤트 종류로 고름.
 * 짜임 근거 docs/design/web-banner-refs/README.md · 약속 docs/agents/round1/P-027-web-banner.md · 그림 지시 lib/auto/webBanner.ts
 */
export const WEB_LOOKS = ["wbside", "wbcenter", "wbsplit"] as const;
/**
 * 웹배너 실물 사진 틀 (2026-12-01 대표 레퍼런스 10 · 11 "이런 게 웹배너 광고야"): 할인 크게 · 기획전 띠 · 배달앱 띠 — 3D 소품 없이 실물 사진.
 * 엔진 · 시험 화면에는 있고, 손님 디자인 목록(WEB_LOOKS 를 쓰는 화면)에는 시험 그림을 본 뒤 넣는다
 */
// + 2026-12-01 대표 레퍼런스 12 · 13 ("레퍼런스를 참고를 잘해 · 홍보물이랑 다를 거 없어"): 문양 바탕 · 사진 + 붓글씨 · 원형 사진 · 빛나는 숫자
// + P-030 2026-12-01 대표 레퍼런스 "요런 디자인은 못 따라 하나?": 진한 단색 · 가운데 기울인 상품 · 양쪽 두 열 큰 글 · 가는 선으로 잇기
export const WEB_REAL_LOOKS = [
  "wbsale",
  "wbweek",
  "wbdeliver",
  "wbmotif",
  "wbphoto",
  "wbcircle",
  "wbglow",
  "wbbridge",
] as const;
/**
 * 카드뉴스 새 엔진 짜임 — 정보형 (2026-12-01 대표 "인스타 카드뉴스는 정보성 공유글이야"): 표지 · 안쪽 장 · 요약·저장 장 · 가게 장.
 * 지금은 관리자 시험 화면에서만 (손님 목록 · CARDS_OPEN 밖). 그림 지시 lib/auto/cardLooks.ts, 근거 docs/design/cardnews-refs/README.md
 */
export const CARD_LOOKS = [
  "cncover",
  "cninner",
  "cnlist",
  "cntext",
  "cnsummary",
  "cnshop",
  "cnbigcover",
  "cnspot",
  "cnduo",
  "cnevent",
  "cnclose",
] as const;
export const FULL_LOOKS = [
  "now",
  "plain",
  "owner",
  "real",
  "free",
  "nodraft",
  "studio",
  "bleed",
  "block",
  "minimal",
  ...TECH_LOOKS,
  "retro",
  ...MED_LOOKS,
  ...RESEARCH_LOOKS,
  ...WEB_LOOKS,
  ...WEB_REAL_LOOKS,
  ...CARD_LOOKS,
  "fit",
] as const;
export type FullLook = (typeof FULL_LOOKS)[number];
export const FULL_LOOK_LABELS: Record<FullLook, string> = {
  now: "지금 (비교용)",
  plain: "A 배경 단순",
  owner: "B 사장님 사진",
  real: "D 사실적인 AI 사진",
  free: "E 밑그림 느슨하게",
  nodraft: "F 밑그림 없이 통째로",
  studio: "G 스튜디오 톤온톤",
  bleed: "H 풀 사진",
  darktable: "T 한상 다크",
  callout: "U 콜아웃 라벨",
  macro: "V 질감 접사",
  bodycrop: "W 부분 클로즈업",
  triptych: "X 3단 나눔",
  mono: "Y 흑백 + 한 색",
  serif: "Z 세리프 화보",
  glyph: "AA 큰 한 글자",
  brushv: "AB 세로 붓글씨",
  riso: "AE 리소 그림",
  diner: "AF 다이너",
  popcollage: "AG 팝 콜라주",
  scrapbook: "AH 스크랩북",
  datebig: "AJ 큰 날짜",
  infopanel: "AK 정보 패널",
  promohero: "AL 모델 크게",
  promolist: "AM 체크·가격 줄",
  promoband: "AN 사진 + 강조 띠",
  estcard: "ES1 에스테틱 · 인물 + 가격 카드",
  estface: "ES2 에스테틱 · 얼굴 클로즈업",
  estprice: "ES3 에스테틱 · 인물 가격표",
  eststill: "ES4 에스테틱 · 정물 한 컷",
  estcare: "ES5 에스테틱 · 관리 장면",
  estquiet: "ES6 에스테틱 · 여백 안내",
  wbside: "WB1 웹배너 · 글 + 상품 한쪽",
  wbcenter: "WB2 웹배너 · 가운데 제목",
  wbsplit: "WB3 웹배너 · 반반",
  wbsale: "WB4 웹배너 · 할인 크게",
  wbweek: "WB5 웹배너 · 기획전 띠",
  wbdeliver: "WB6 웹배너 · 배달앱 띠",
  wbmotif: "WB7 웹배너 · 문양 바탕",
  wbphoto: "WB8 웹배너 · 사진 + 붓글씨",
  wbcircle: "WB9 웹배너 · 원형 사진",
  wbglow: "WB10 웹배너 · 빛나는 숫자",
  wbbridge: "WB11 웹배너 · 양쪽 글 + 가운데 상품",
  cncover: "CN1 카드뉴스 · 표지 (사진 + 왼쪽 아래 작은 제목)",
  cninner: "CN2 카드뉴스 · 안쪽 장 (번호 소제목 + 설명 + 팁)",
  cnlist: "CN5 카드뉴스 · 안쪽 장 (체크 목록)",
  cntext: "CN6 카드뉴스 · 안쪽 장 (글 중심)",
  cnbigcover: "CN7 카드뉴스 · 큰 표지 (칩 + 콜라주)",
  cnspot: "CN8 카드뉴스 · 이름표 줄 (장소 하나)",
  cnduo: "CN9 카드뉴스 · 두 곳 나란히",
  cnevent: "CN10 카드뉴스 · 참여 이벤트",
  cnclose: "CN11 카드뉴스 · 마무리 (태그 권유)",
  cnsummary: "CN3 카드뉴스 · 요약·저장 장",
  cnshop: "CN4 카드뉴스 · 가게 장",
  block: "I 컬러 블록",
  minimal: "J 미니멀",
  fit: "K 자유 디자인 (업종 틀 안에서)",
  arch: "K 아치 프레임",
  halves: "L 스플릿",
  bento: "M 벤토 그리드",
  sticker: "N 스티커 배지",
  annotate: "O 손글씨 메모",
  duotone: "P 듀오톤",
  receipt: "Q 영수증",
  pattern: "R 반복 패턴",
  retro: "S 레트로",
  medgrid: "의료 · 진료 안내판",
  medchart: "의료 · 의학 그래픽",
  mednotice: "의료 · 달력 안내",
  medclean: "의료 · 사물 화보",
  medmodel: "의료 · 건강 인물",
  medface: "의료 · 시술 포인트",
  medframe: "의료 · 시술 화보",
  medprofile: "의료 · 의료진 프로필",
};
/** 진짜 사진을 주인공으로 받는 조건 */
/** 사장님 사진을 받는 조건: B(오려 붙임) · E·G(사진 속 상품을 그대로 다시 그림, 2026-11-19, 사진은 선택) */
/** H·I·J (2026-11-20 새 손님 디자인) 도 사장님 사진 속 상품을 그대로 다시 그린다 */
// 2026-11-22 레퍼런스 기법 중 사장님 상품 사진을 그대로 다시 그릴 수 있는 것 (질감 접사·부분 클로즈업·리소 그림·격자·큰 날짜는 짜임이 달라 뺌)
export const PHOTO_LOOKS: readonly FullLook[] = [
  "owner",
  "free",
  "studio",
  "bleed",
  "block",
  "minimal",
  ...TECH_LOOKS,
  "retro",
  ...MED_LOOKS,
  "fit",
  "darktable",
  "callout",
  "triptych",
  "mono",
  "serif",
  "glyph",
  "brushv",
  "diner",
  "popcollage",
  "scrapbook",
  "infopanel",
  "datebig",
  "promohero",
  "promolist",
  "promoband",
  "estcard",
  "estface",
  "estprice",
  "eststill",
  "estcare",
  "estquiet",
  ...WEB_LOOKS,
  ...WEB_REAL_LOOKS,
  ...CARD_LOOKS,
];

type TextColors = { pill: string; pillText: string; ink: string; sub: string };
type BlockOpts = {
  x: number;
  y: number;
  align: "left" | "right" | "center";
  maxW: number;
  pointsW: number;
  head: number;
  colors: TextColors;
};

/** 머리글(알약) · 큰 제목 · 특징 묶음. 끝난 아래쪽 y 를 함께 돌려준다. W = 글자 크기 기준 (짧은 변) */
function textBlock(
  d: DraftInput,
  W: number,
  measure: Measure,
  o: BlockOpts,
): { ops: DraftOp[]; bottom: number } {
  const ops: DraftOp[] = [];
  const left = (w: number) =>
    o.align === "left" ? o.x : o.align === "right" ? o.x - w : o.x - w / 2;
  let y = o.y;
  const label = d.label.trim();
  if (label) {
    const size = Math.round(W * 0.034);
    const w = Math.min(o.maxW, measure(label, size, 700) + size * 1.6);
    const h = Math.round(size * 2);
    const rx = left(w);
    ops.push({ kind: "rect", x: rx, y, w, h, color: o.colors.pill, radius: h / 2 });
    ops.push({
      kind: "text",
      text: label,
      x: rx + w / 2,
      y: y + h / 2,
      size,
      weight: 700,
      color: o.colors.pillText,
      align: "center",
    });
    y += h + Math.round(W * 0.035);
  }
  // 큰 제목: 가장 긴 줄이 칸 너비에 들어갈 때까지 줄인다
  const head = lines(d.headline, 2);
  let hs = Math.round(o.head);
  while (hs > W * 0.05 && head.some((t) => measure(t, hs, 800) > o.maxW)) hs -= 2;
  for (const t of head) {
    ops.push({
      kind: "text",
      text: t,
      x: o.x,
      y: y + hs * 0.6,
      size: hs,
      weight: 800,
      color: o.colors.ink,
      align: o.align,
    });
    y += Math.round(hs * 1.18);
  }
  y += Math.round(W * 0.03);
  const ps = Math.round(W * 0.042);
  const pts = lines(d.points, 6).map((t) => t.replace("|", " ")); // 네 줄까지 (상황 칸 값, 2026-11-20), 시술 홍보만 여섯 줄 (TREATMENT_LINES)
  pts.forEach((t, i) => {
    let size = ps;
    while (size > W * 0.028 && measure(t, size, 600) > o.pointsW) size -= 1;
    ops.push({
      kind: "text",
      text: t,
      x: o.x,
      y: y + size * 0.6,
      size,
      weight: 600,
      color: o.colors.sub,
      align: o.align,
    });
    y += i === pts.length - 1 ? Math.round(ps * 1.2) : Math.round(ps * 1.7);
  });
  return { ops, bottom: y };
}

const shiftY = (ops: DraftOp[], dy: number): DraftOp[] => ops.map((o) => ({ ...o, y: o.y + dy }));

export function layoutDraft(
  d: DraftInput,
  aspect: DraftAspect,
  palette: DraftPalette,
  measure: Measure,
  layout: DraftLayout = "left",
): { width: number; height: number; ops: DraftOp[] } {
  const { width: W, height: H } = DRAFT_SIZES[aspect];
  // 글자·여백·띠 크기는 짧은 변(U) 기준: 세로형·정사각은 U = 가로라 예전과 같고, 가로형(16:9)은 가로가 길다고 제목이 커져 세로로 넘치지 않는다
  const U = Math.min(W, H);
  const pad = Math.round(U * 0.075);
  const inner = W - pad * 2;
  const ops: DraftOp[] = [{ kind: "rect", x: 0, y: 0, w: W, h: H, color: palette.bg }];
  const bandH = Math.round(U * 0.095);
  const by = H - bandH;
  const normal: TextColors = {
    pill: palette.accent,
    pillText: "#ffffff",
    ink: palette.ink,
    sub: palette.sub,
  };

  if (layout === "left") {
    ops.push(
      ...textBlock(d, U, measure, {
        x: pad,
        y: pad,
        align: "left",
        maxW: inner,
        pointsW: inner * 0.62,
        head: U * 0.125,
        colors: normal,
      }).ops,
    );
  } else if (layout === "right") {
    ops.push(
      ...textBlock(d, U, measure, {
        x: W - pad,
        y: pad,
        align: "right",
        maxW: inner * 0.7,
        pointsW: inner * 0.55,
        head: U * 0.115,
        colors: normal,
      }).ops,
    );
  } else if (layout === "center") {
    ops.push(
      ...textBlock(d, U, measure, {
        x: W / 2,
        y: pad,
        align: "center",
        maxW: inner,
        pointsW: inner,
        head: U * 0.12,
        colors: normal,
      }).ops,
    );
  } else if (layout === "heroTop") {
    // 글 묶음을 띠 바로 위에 붙인다 (튀어나온 가격 자리만큼 띄움). 위쪽은 주인공 자리
    const b = textBlock(d, U, measure, {
      x: pad,
      y: 0,
      align: "left",
      maxW: inner * 0.85,
      pointsW: inner * 0.7,
      head: U * 0.11,
      colors: normal,
    });
    ops.push(...shiftY(b.ops, by - Math.round(U * 0.075) - b.bottom));
  } else if (layout === "card") {
    // 흰 카드 (왼쪽 위). 장면·주인공은 화면 전체 바탕
    const cx = Math.round(pad * 0.6);
    const cp = Math.round(U * 0.045);
    const cardW = Math.round(W * 0.6);
    const b = textBlock(d, U, measure, {
      x: cx + cp,
      y: cx + cp,
      align: "left",
      maxW: cardW - cp * 2,
      pointsW: cardW - cp * 2,
      head: U * 0.1,
      colors: normal,
    });
    ops.push(
      {
        kind: "rect",
        x: cx,
        y: cx,
        w: cardW,
        h: b.bottom - cx + cp * 0.6,
        color: "#ffffff",
        radius: Math.round(U * 0.03),
      },
      ...b.ops,
    );
  } else {
    // split: 왼쪽 절반 색 판(띠와 같은 색) 위에 흰 글, 오른쪽 절반은 장면
    const half = Math.round(W * 0.5);
    ops.push({ kind: "rect", x: 0, y: 0, w: half, h: by, color: palette.band });
    const colors: TextColors = {
      pill: palette.bg,
      pillText: palette.ink,
      ink: palette.onBand,
      sub: palette.onBand,
    };
    ops.push(
      ...textBlock(d, U, measure, {
        x: pad,
        y: pad,
        align: "left",
        maxW: half - pad * 1.6,
        pointsW: half - pad * 1.6,
        head: U * 0.1,
        colors,
      }).ops,
    );
  }

  // 아래 띠: 왼쪽 가게 이름, 오른쪽 가격 (정가는 가격 왼쪽에 작게, 가운데 줄)
  // 띠 밖으로 튀어나온 가격 (2026-11-17 사용자 지시 "선을 긋되, 가격이 살짝 커지게 튀어나오게끔 해서 주목하게"):
  // 판매가를 띠보다 조금 크게 그려 글자 아래쪽은 띠 안, 위쪽 1/4 쯤만 띠 위로 넘치게 한다. 넘친 부분이 바탕에서도 읽히게 띠 색 바깥 테두리를 두른다
  // (띠 안에서는 같은 색이라 안 보임). 가게 이름·정가는 띠 안 가운데.
  ops.push({ kind: "rect", x: 0, y: by, w: W, h: bandH, color: palette.band });
  const price = d.price.trim();
  const was = d.was.trim();
  const shop = d.shop.trim();
  let prs = Math.round(U * 0.125);
  let ws = Math.round(U * 0.04);
  let ss = Math.round(U * 0.036);
  const need = () =>
    measure(price, prs, 800) +
    (was ? measure(was, ws, 500) + ws * 0.8 : 0) +
    measure(shop, ss, 600) +
    pad;
  // 자리가 모자라면 정가·가게 이름부터 줄이고, 그래도 모자랄 때만 판매가를 줄인다 (판매가가 주인공)
  while (need() > inner) {
    if (ws > U * 0.032) ws -= 1;
    else if (ss > U * 0.03) ss -= 1;
    else if (prs > U * 0.07) prs -= 2;
    else break;
  }
  const cy = by + bandH / 2;
  // 숫자 높이 ≈ 글자 크기의 0.72 → 숫자 아래쪽이 띠 높이의 72% 쯤에 오게 (가운데 기준선) = 숫자 위쪽 1/4 쯤만 띠 밖 ("살짝")
  const py = by + bandH * 0.72 - prs * 0.36;
  if (price)
    ops.push({
      kind: "text",
      text: price,
      x: W - pad,
      y: py,
      size: prs,
      weight: 800,
      color: palette.onBand,
      align: "right",
      outline: { color: palette.band, width: Math.round(prs * 0.1) },
    });
  if (was)
    ops.push({
      kind: "text",
      text: was,
      x: W - pad - measure(price, prs, 800) - ws * 0.8,
      y: cy,
      size: ws,
      weight: 500,
      color: palette.onBand,
      align: "right",
      strike: true,
    });
  if (shop)
    ops.push({
      kind: "text",
      text: shop,
      x: pad,
      y: cy,
      size: ss,
      weight: 600,
      color: palette.onBand,
      align: "left",
    });

  return { width: W, height: H, ops };
}
