import { z } from "zod";

/**
 * 배너 설계도 (AI 아트디렉터가 만들고, specRender.ts 가 그린다).
 *
 * 순서는 고정: 머리 → 메인 사진(hero) → 한정 띠 → 배지 → 2줄 제목 → 부제 → 강조 상자 → 정보 블록 → 혜택 → 연락처
 * 다양성은 각 칸의 종류(variant)·색·글꼴·문구·사진 연출에서 나온다. 빈 문자열인 칸은 그리지 않는다.
 * 가격·전화번호·주소는 설계도가 아니라 가게 정보(Facts)에서 그대로 넣는다.
 */

const HEX = /^#[0-9a-fA-F]{6}$/;
// AI 출력 하나가 조금 어긋나도 설계도 전체를 버리지 않게 너그럽게 고쳐 받는다
// (칸이 빠졌거나 null·숫자·다른 값이 와도 기본값으로 채운다. 업종이 늘며 응답이 다양해져 형식 오류로 실패하던 것 방지)
const text = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : typeof v === "string" && v ? [v] : []);
const s = (max: number) => z.unknown().optional().transform((v) => text(v).slice(0, max));
const hex = (fallback: string) => z.unknown().optional().transform((v) => (typeof v === "string" && HEX.test(v) ? v : fallback));
const pick = <const T extends string>(vals: readonly [T, ...T[]]) => z.unknown().optional().transform((v): T => (vals.includes(v as T) ? (v as T) : vals[0]));
const num = z.unknown().optional().transform((v) => {
  const n = typeof v === "number" ? v : Number(text(v).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? Math.min(1000, Math.max(0, n)) : 0;
});
const obj = <T extends z.ZodRawShape>(shape: T) => z.preprocess((v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}), z.object(shape));
const arr = <T extends z.ZodType>(item: T, max: number) => z.unknown().optional().transform((v) => list(v).slice(0, max)).pipe(z.array(item));
const pair = (max: number) => z.unknown().optional().transform((v): [string, string] => { const a = list(v); return [text(a[0]).slice(0, max), text(a[1]).slice(0, max)]; });
const triple = (max: number) => z.unknown().optional().transform((v): [string, string, string] => { const a = list(v); return [text(a[0]).slice(0, max), text(a[1]).slice(0, max), text(a[2]).slice(0, max)]; });

export const specSchema = obj({
  name: s(30),
  theme: obj({
    bg: hex("#f5f1ea"),
    ink: hex("#1d1d1d"),
    muted: hex("#5b5b5b"),
    accent: hex("#1d5f7c"),
    accent2: hex("#86d0f0"),
    accent3: hex("#ffffff"),
    soft: hex("#ffffff"),
    titleFont: pick(["gothic", "serif"]),
  }),
  header: obj({ align: pick(["center", "left"]), ko: s(20), en: s(30), sub: s(30) }),
  hero: obj({
    kind: pick(["full", "band", "arch", "circle"]),
    word: s(16),
    bubble: pair(24),
    stamp: pair(10),
    imagePrompt: s(700),
  }),
  ribbon: obj({ title: s(24), sub: s(36) }),
  badge: obj({ text: s(26), tag: s(8) }),
  headline: obj({ line1: s(18), line2: s(18), emphasis: pick(["color", "marker"]), align: pick(["left", "center"]) }),
  sub: s(70),
  callout: obj({ a: triple(24), b: triple(24) }),
  info: obj({
    kind: pick(["none", "steps", "chips", "checklist", "compare"]),
    eyebrow: s(30),
    title: s(26),
    items: arr(obj({ label: s(12), title: s(10), desc: s(36) }), 3),
    chips: arr(s(16), 6),
    compare: obj({ label: s(10), a: obj({ name: s(8), value: num, unit: s(6) }), b: obj({ name: s(8), value: num, unit: s(6) }) }),
  }),
  offer: obj({
    kind: pick(["band", "coupon", "bigprice"]),
    eyebrow: s(24),
    title: s(26),
    note: s(50),
    original: s(14),
    price: s(12),
    percent: s(5),
    extra: pair(30),
    program: s(40),
    detail: s(80),
  }),
  disclaimer: s(80),
});

export type BannerSpec = z.infer<typeof specSchema>;

/** 가게 정보 (설계도와 따로, 그대로 넣는 값) */
export type Facts = { phone: string; address: string; contactLabel: string; cta: string; qr: string | null };

/** Claude 에게 보여 주는 설계도 형식 (위 zod 와 같은 모양). 구조화 출력으로 쓰면 문법이 너무 커서 거절되므로 지시문에 넣는다 */
const str = { type: "string" } as const;
const strs = (n: number) => ({ type: "array", items: str, description: `정확히 ${n}개` }) as const;
export const SPEC_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "theme", "header", "hero", "ribbon", "badge", "headline", "sub", "callout", "info", "offer", "disclaimer"],
  properties: {
    name: { type: "string", description: "이 안의 짧은 이름 (예: 물빛 수분 · 단계형)" },
    theme: {
      type: "object",
      additionalProperties: false,
      required: ["bg", "ink", "muted", "accent", "accent2", "accent3", "soft", "titleFont"],
      properties: {
        bg: { type: "string", description: "바탕색 HEX" },
        ink: { type: "string", description: "본문 진한 글자색 HEX" },
        muted: { type: "string", description: "보조 글자색 HEX" },
        accent: { type: "string", description: "주 강조색 HEX (바탕 위 글자로도 읽혀야 함)" },
        accent2: { type: "string", description: "두 번째 강조색 HEX (사진 위 제목 둘째 줄·막대·배지)" },
        accent3: { type: "string", description: "세 번째 강조색 HEX (진한 상자 안 강조 낱말)" },
        soft: { type: "string", description: "칩·캡슐 바탕 연한색 HEX" },
        titleFont: { type: "string", enum: ["gothic", "serif"] },
      },
    },
    header: { type: "object", additionalProperties: false, required: ["align", "ko", "en", "sub"], properties: { align: { type: "string", enum: ["center", "left"] }, ko: str, en: str, sub: str } },
    hero: {
      type: "object",
      additionalProperties: false,
      required: ["kind", "word", "bubble", "stamp", "imagePrompt"],
      properties: {
        kind: { type: "string", enum: ["full", "band", "arch", "circle"] },
        word: { type: "string", description: "사진 곁 큰 테두리 영문 1~2낱말 (없으면 빈 문자열)" },
        bubble: { ...strs(2), description: "말풍선 2줄 (안 쓰면 빈 문자열 2개)" },
        stamp: { ...strs(2), description: "원형 도장 [작은 글, 큰 글] (안 쓰면 빈 문자열 2개)" },
        imagePrompt: { type: "string", description: "메인 사진 영문 프롬프트. 글자·로고 없이, 글 놓일 자리를 비우게" },
      },
    },
    ribbon: { type: "object", additionalProperties: false, required: ["title", "sub"], properties: { title: str, sub: str } },
    badge: { type: "object", additionalProperties: false, required: ["text", "tag"], properties: { text: str, tag: str } },
    headline: {
      type: "object",
      additionalProperties: false,
      required: ["line1", "line2", "emphasis", "align"],
      properties: { line1: str, line2: str, emphasis: { type: "string", enum: ["color", "marker"] }, align: { type: "string", enum: ["left", "center"] } },
    },
    sub: str,
    callout: { type: "object", additionalProperties: false, required: ["a", "b"], properties: { a: strs(3), b: strs(3) } },
    info: {
      type: "object",
      additionalProperties: false,
      required: ["kind", "eyebrow", "title", "items", "chips", "compare"],
      properties: {
        kind: { type: "string", enum: ["steps", "chips", "checklist", "compare", "none"] },
        eyebrow: str,
        title: str,
        items: { type: "array", items: { type: "object", additionalProperties: false, required: ["label", "title", "desc"], properties: { label: str, title: str, desc: str } } },
        chips: { type: "array", items: str },
        compare: {
          type: "object",
          additionalProperties: false,
          required: ["label", "a", "b"],
          properties: {
            label: str,
            a: { type: "object", additionalProperties: false, required: ["name", "value", "unit"], properties: { name: str, value: { type: "number" }, unit: str } },
            b: { type: "object", additionalProperties: false, required: ["name", "value", "unit"], properties: { name: str, value: { type: "number" }, unit: str } },
          },
        },
      },
    },
    offer: {
      type: "object",
      additionalProperties: false,
      required: ["kind", "eyebrow", "title", "note", "original", "price", "percent", "extra", "program", "detail"],
      properties: {
        kind: { type: "string", enum: ["band", "coupon", "bigprice"] },
        eyebrow: str,
        title: str,
        note: str,
        original: str,
        price: { type: "string", description: "숫자와 쉼표만 (예: 80,000). 자료에 없으면 빈 문자열" },
        percent: str,
        extra: strs(2),
        program: str,
        detail: str,
      },
    },
    disclaimer: str,
  },
} as const;

// ───────────────────────── 색 대비 지키기 ─────────────────────────

function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function mix(hex: string, to: string, t: number): string {
  const p = parseInt(hex.slice(1), 16);
  const q = parseInt(to.slice(1), 16);
  const ch = (sh: number) => Math.round(((p >> sh) & 255) * (1 - t) + ((q >> sh) & 255) * t);
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, "0")).join("")}`;
}
/** 바탕과 대비가 min 이 될 때까지 어둡게(또는 밝게) */
function ensure(fg: string, bg: string, min: number): string {
  const towards = lum(bg) > 0.4 ? "#000000" : "#ffffff";
  let c = fg;
  for (let i = 0; i < 12 && contrast(c, bg) < min; i++) c = mix(c, towards, 0.12);
  return c;
}

/** AI 가 고른 색을 인쇄해도 읽히게 고친다 (가이드 8장 인쇄 가독성) */
export function safeTheme(t: BannerSpec["theme"]): BannerSpec["theme"] {
  return {
    ...t,
    ink: ensure(t.ink, t.bg, 7),
    muted: ensure(t.muted, t.bg, 4.5),
    accent: ensure(t.accent, t.bg, 3.2),
    accent3: ensure(t.accent3, t.accent, 3),
    soft: contrast(t.soft, t.ink) < 7 ? mix(t.soft, "#ffffff", 0.6) : t.soft,
  };
}

// ───────────────────────── 모범 답안 (예뻐졌다 웰니스 스튜디오 실제 배너 3종) ─────────────────────────

const BRAND = { ko: "예뻐졌다", en: "WELLNESS STUDIO", sub: "웰니스 스튜디오" };
const NONE2: [string, string] = ["", ""];
const NONE3: [string, string, string] = ["", "", ""];
const NO_COMPARE = { label: "", a: { name: "", value: 0, unit: "" }, b: { name: "", value: 0, unit: "" } };

export const EXAMPLE_SPECS: BannerSpec[] = [
  {
    name: "물빛 수분 · 단계형",
    theme: { bg: "#dbe9ef", ink: "#1e2b31", muted: "#4a5a61", accent: "#1d5f7c", accent2: "#86d0f0", accent3: "#ffffff", soft: "#eef5f8", titleFont: "gothic" },
    header: { align: "center", ...BRAND },
    hero: { kind: "full", word: "Moisture", bubble: NONE2, stamp: NONE2, imagePrompt: "Extreme close-up beauty photograph of a young Korean woman's eye and cheek half submerged in clear rippling water, fresh water droplets on dewy skin, cool aqua and teal tones, soft diffused light, the lower half of the frame calm and slightly darker for text." },
    ribbon: { title: "", sub: "" },
    badge: { text: "두피 + 얼굴 리프팅 + 수분", tag: "90분" },
    headline: { line1: "찬바람에 바싹 마른 피부,", line2: "수분으로 채우세요.", emphasis: "color", align: "left" },
    sub: "얼굴만 마르는 게 아니에요. 두피 · 모발 · 피부까지\n한 번에 채우는 수분 케어",
    callout: { a: NONE3, b: NONE3 },
    info: {
      kind: "steps",
      eyebrow: "Deep Moisture Care",
      title: "비우고, 끌어올리고, 채우는 90분",
      items: [
        { label: "Step 1", title: "비우기", desc: "두피 딥클렌징\n승모근·데콜테 이완" },
        { label: "Step 2", title: "끌어올리기", desc: "얼굴 리프팅\n클렌징 · 맞춤 제품" },
        { label: "Step 3", title: "채우기", desc: "수분팩 집중 마무리\n모발 수분케어" },
      ],
      chips: [],
      compare: NO_COMPARE,
    },
    offer: { kind: "band", eyebrow: "First Visit", title: "첫 방문 50% 이벤트", note: "※ 1인 1회 한정", original: "", price: "80,000", percent: "", extra: NONE2, program: "", detail: "" },
    disclaimer: "※ 금액권 이용 고객님 한정 · 일반 결제 시 추가 요금 발생",
  },
  {
    name: "재치 있는 이벤트 · 큰 가격",
    theme: { bg: "#efebe4", ink: "#1d1d1d", muted: "#5b5b5b", accent: "#2e7cbf", accent2: "#2e7cbf", accent3: "#ffffff", soft: "#ffffff", titleFont: "gothic" },
    header: { align: "left", ...BRAND },
    hero: { kind: "band", word: "", bubble: ["이런 계절엔 나도 관리한다냥", "넌 안 할 거냐옹?"], stamp: ["이벤트 기간", "딱 한 달!"], imagePrompt: "Funny photograph of a fluffy orange cat wearing a white towel turban and a green clay face mask, relaxed spa mood, sitting on a beige sofa, warm soft daylight, centered subject, plain upper corners." },
    ribbon: { title: "용호동 입주민 한정 혜택", sub: "자이 · 더블유 · 빌리브 · LG" },
    badge: { text: "", tag: "" },
    headline: { line1: "", line2: "", emphasis: "color", align: "center" },
    sub: "",
    callout: { a: NONE3, b: NONE3 },
    info: { kind: "none", eyebrow: "", title: "", items: [], chips: [], compare: NO_COMPARE },
    offer: {
      kind: "bigprice",
      eyebrow: "",
      title: "두피 · 얼굴 · 승모 관리",
      note: "첫 방문 50% 이벤트가 {original} → 입주민 특별가",
      original: "80,000원",
      price: "75,000",
      percent: "",
      extra: ["+ 네이버 리뷰 작성 시 5,000원 추가 할인", "최대 10,000원 할인"],
      program: "두피 + 얼굴 리프팅 + 수분 · 90분 · 6단계 풀코스",
      detail: "두피 딥클렌징 · 승모근·데콜테 이완 · 얼굴 윤곽관리\n클렌징·맞춤 제품 · 수분팩 마무리 · 샴푸·모발케어",
    },
    disclaimer: "※ 금액권 이용 고객님 한정 · 일반 결제 시 추가 요금 발생 · 1인 1회 한정",
  },
  {
    name: "근거 강조 · 쿠폰",
    theme: { bg: "#fbf0b6", ink: "#1d1d1d", muted: "#555555", accent: "#1f6b5e", accent2: "#e8506b", accent3: "#ffd84d", soft: "#fdf7dc", titleFont: "serif" },
    header: { align: "center", ...BRAND },
    hero: { kind: "arch", word: "Lift up", bubble: NONE2, stamp: ["리프팅은", "두피부터!"], imagePrompt: "Clean beauty portrait of a young Korean woman with smooth glowing skin and hair pulled back, front facing, bare shoulders, plain soft sky blue studio background, even soft lighting." },
    ribbon: { title: "", sub: "" },
    badge: { text: "두피 + 얼굴 리프팅", tag: "" },
    headline: { line1: "얼굴 리프팅,", line2: "두피부터 시작됩니다.", emphasis: "marker", align: "center" },
    sub: "",
    callout: { a: ["두피가 처지면 얼굴은 ", "2.5배", " 더 처집니다."], b: ["그래서 ", "두피부터 끌어올려야", " 얼굴이 올라갑니다."] },
    info: {
      kind: "compare",
      eyebrow: "",
      title: "",
      items: [],
      chips: ["두피 딥클렌징", "두피 근막 리프팅", "목·승모근 이완", "얼굴 윤곽 리프팅", "수분팩 마무리", "샴푸 · 모발케어"],
      compare: { label: "처짐 비교", a: { name: "두피", value: 1, unit: "cm" }, b: { name: "얼굴", value: 2.5, unit: "cm" } },
    },
    offer: { kind: "coupon", eyebrow: "FIRST VISIT COUPON", title: "두피 + 얼굴 리프팅", note: "", original: "160,000원", price: "80,000", percent: "50%", extra: NONE2, program: "", detail: "" },
    disclaimer: "※ 1인 1회 한정 · 금액권 이용 고객님 한정 · 일반 결제 시 추가 요금 발생",
  },
];

/** 같은 블록을 새로 조합한 예 (엔진이 틀이 아니라 조합이라는 것을 보여 주는 용도) */
export const REMIX_SPECS: BannerSpec[] = [
  {
    ...EXAMPLE_SPECS[0],
    name: "고요한 고급 · 원형 사진 + 체크",
    theme: { bg: "#f3eee7", ink: "#2a2420", muted: "#6b6058", accent: "#7a5a3c", accent2: "#c9a77c", accent3: "#f3e2c4", soft: "#fbf8f3", titleFont: "serif" },
    header: { align: "center", ...BRAND },
    hero: { kind: "circle", word: "Calm", bubble: NONE2, stamp: ["11월", "한정"], imagePrompt: "Quiet luxury still life of a glass serum bottle on folded linen towel with smooth spa stones, warm beige natural window light, soft shadows, centered composition." },
    badge: { text: "아로마 바디 + 페이셜", tag: "120분" },
    headline: { line1: "지친 하루 끝,", line2: "온전한 휴식을 드려요.", emphasis: "marker", align: "center" },
    sub: "따뜻한 아로마 오일과 손끝 관리로 몸과 피부를 함께 쉬게 해요",
    info: { kind: "checklist", eyebrow: "", title: "이런 분께 추천해요", items: [], chips: ["어깨·목이 자주 뭉치는 분", "피부가 칙칙해진 분", "잠을 깊게 못 자는 분", "선물용 관리를 찾는 분"], compare: NO_COMPARE },
    offer: { kind: "coupon", eyebrow: "WELCOME COUPON", title: "아로마 바디 + 페이셜", note: "", original: "180,000원", price: "99,000", percent: "45%", extra: NONE2, program: "", detail: "" },
  },
  {
    ...EXAMPLE_SPECS[1],
    name: "밝은 이벤트 · 띠 사진 + 칩",
    theme: { bg: "#fde9ee", ink: "#3a1d27", muted: "#7a5763", accent: "#d0436b", accent2: "#f28aa5", accent3: "#ffe066", soft: "#ffffff", titleFont: "gothic" },
    header: { align: "center", ...BRAND },
    hero: { kind: "band", word: "", bubble: ["벌써 연말이에요!", "피부도 준비할 시간"], stamp: ["선착순", "30명"], imagePrompt: "Bright playful photograph of pink peonies, a glass jar of pink face cream and a soft pink towel on a pastel pink table, airy daylight, fresh and lovely mood, empty space at upper left." },
    ribbon: { title: "연말 맞이 커플·친구 혜택", sub: "2인 함께 예약 시 적용" },
    badge: { text: "광채 물광 관리", tag: "60분" },
    headline: { line1: "둘이 오면", line2: "둘 다 반값이에요", emphasis: "color", align: "center" },
    info: { kind: "chips", eyebrow: "", title: "", items: [], chips: ["각질 정돈", "수분 앰플", "물광 마사지", "진정 팩", "목·어깨 이완", "보습 마무리"], compare: NO_COMPARE },
    offer: { kind: "band", eyebrow: "With Friend", title: "2인 동시 예약 50%", note: "※ 12월 31일까지", original: "", price: "60,000", percent: "", extra: NONE2, program: "", detail: "" },
  },
];

/** 메인 사진 비율 (fal.ai) */
export function heroAspect(kind: BannerSpec["hero"]["kind"]): "9:16" | "1:1" | "2:3" | "4:3" {
  return kind === "full" ? "9:16" : kind === "arch" ? "2:3" : kind === "band" ? "1:1" : "1:1";
}
