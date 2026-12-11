import type { StyleId } from "./presets";
import type { PhotoLook } from "./looks";

/**
 * 자동 제작 옵션 (Suno 처럼 골라서 맞춤 디자인).
 * 1단계는 AI 없이 규칙으로 조합한다. "원하는 느낌"(wish)은 2단계에서 Claude 가 읽는다.
 */

export type Purpose = "open" | "event" | "welcome" | "price" | "holiday" | "membership";
export type Mood = "luxury" | "warm" | "clean" | "bright" | "chic" | "natural";
export type Audience = "young" | "middle" | "all";
export type Tone = "polite" | "friendly" | "bold";

export const PURPOSES: { id: Purpose; label: string }[] = [
  { id: "open", label: "오픈" },
  { id: "event", label: "시즌 이벤트" },
  { id: "welcome", label: "신규 고객 할인" },
  { id: "price", label: "가격표" },
  { id: "holiday", label: "휴무 공지" },
  { id: "membership", label: "회원권" },
];

export const MOODS: { id: Mood; label: string }[] = [
  { id: "luxury", label: "고급스러운" },
  { id: "warm", label: "따뜻한" },
  { id: "clean", label: "깔끔한" },
  { id: "bright", label: "화사한" },
  { id: "chic", label: "시크한" },
  { id: "natural", label: "자연주의" },
];

export const AUDIENCES: { id: Audience; label: string }[] = [
  { id: "young", label: "20~30대" },
  { id: "middle", label: "40~50대" },
  { id: "all", label: "전 연령" },
];

export const TONES: { id: Tone; label: string }[] = [
  { id: "polite", label: "정중하게" },
  { id: "friendly", label: "친근하게" },
  { id: "bold", label: "짧고 강하게" },
];

/** 자동 제작에서 고를 수 있는 크기 (templates.ts BANNER_SIZES 의 id) */
export const AUTO_SIZE_IDS = ["xbanner", "banner3000", "a2", "a3", "a4", "sns"] as const;
export const SIZE_SHORT: Record<string, string> = {
  xbanner: "X배너",
  banner3000: "현수막",
  a2: "포스터",
  a3: "포스터 A3",
  a4: "전단지 A4",
  sns: "인스타 피드 1:1",
  sns45: "인스타 피드 4:5",
  web: "웹 광고배너",
  story: "스토리·세로 배너",
  blog: "블로그 글",
};
/** 내 디자인·최근 작업에 보이는 크기 이름. 수정 화면 디자인(원본 크기 "px-가로x세로")은 개발용 이름 대신 "수정 디자인" (2026-11-22 점검) */
export function sizeLabel(id: string): string {
  return (
    SIZE_SHORT[id] ?? SAVED_SIZE_NAME[id] ?? (id.startsWith("px-") ? editedName(id) : "홍보물")
  );
}
/**
 * 수정 화면에서 고친 디자인: 원본 비율로 무엇을 고친 것인지 (2026-11-25 P-001 #28: "수정 디자인"만으로는 원본과의 관계가 안 보였음).
 * 새 엔진 비율 3:4 포스터 · 1:1 인스타 피드 · 4:5 인스타 피드 · 16:9 웹 광고배너 · 9:16 스토리, 그 밖은 "고친 디자인"
 */
function editedName(id: string): string {
  const m = /^px-(\d+)x(\d+)$/.exec(id);
  const r = m ? Number(m[1]) / Number(m[2]) : 0;
  const near = (x: number) => Math.abs(r - x) < 0.02;
  const base = near(3 / 4)
    ? "포스터"
    : near(1) || near(4 / 5)
      ? "인스타 피드"
      : near(16 / 9)
        ? "웹 광고배너"
        : near(9 / 16)
          ? "스토리"
          : null;
  return base ? `${base} · 고친 것` : "고친 디자인";
}
/** 내 디자인에만 나오는 안쪽 규격 이름을 손님 말로 (2026-11-25 컨설팅: 카드뉴스가 "card45"로 보였음). 모르는 이름은 "홍보물" */
const SAVED_SIZE_NAME: Record<string, string> = {
  card45: "카드뉴스 · 세로 4:5",
  card11: "카드뉴스 · 1:1",
  cards: "카드뉴스",
  banner5000: "현수막",
  blogphoto: "블로그 사진",
  coupon: "쿠폰",
  stamp: "스탬프 카드",
  ticket: "할인권",
  menu: "메뉴판",
};
/** 기본으로 골라 둔 상품: 포스터 (2026-11-18 주력 6가지로 바뀌며 X배너 → 포스터, 배너는 "그 밖에") */
export const DEFAULT_SIZES = ["a2"];

/**
 * 디자인 스타일 (한 번에 하나). auto = AI 가 가이드 스타일 중 골라 줌.
 * 나머지는 docs/design/design_prompt_guide_2026.pdf 스타일 프리셋 (presets.ts).
 */
export type PresetChoice = "auto" | StyleId;

export const DEFAULT_OPTIONS: AutoOptions = {
  purpose: "event",
  mood: "warm",
  color: null,
  audience: "all",
  tone: "polite",
  sizes: DEFAULT_SIZES,
  preset: "auto",
  wish: "",
  style: "",
  textScale: 1,
  decor: 1,
  look: "auto",
};
export const EMPTY_SHOP: ShopInput = {
  name: "",
  intro: "",
  phone: "",
  benefit: "",
  period: "",
  menus: [{ name: "", price: "" }],
  photo: null,
};

export type MenuItem = { name: string; price: string };

export type ShopInput = {
  name: string;
  intro: string;
  phone: string;
  /** 이벤트 혜택 (예: 첫 방문 20% 할인) */
  benefit: string;
  /** 기간 (예: 10.1 — 10.31) */
  period: string;
  menus: MenuItem[];
  /** 대표 사진 (브라우저 안 주소, 서버로 보내지 않음) */
  photo: string | null;
};

export type AutoOptions = {
  purpose: Purpose;
  mood: Mood;
  /** 직접 고른 주 색. null 이면 분위기에 맞춰 자동 */
  color: string | null;
  audience: Audience;
  tone: Tone;
  /** 만들 크기 (한 번에 하나만. 배열 첫 칸) */
  sizes: string[];
  /** 디자인 스타일 (한 번에 하나) */
  preset: PresetChoice;
  /** 원하는 느낌 (2단계에서 AI 가 반영) */
  wish: string;
  /** 스타일 태그 글 (Suno 의 Styles 칸처럼 눌러서 넣는 낱말들) */
  style: string;
  /** 글자 크기 배율 (0.8 ~ 1.3) */
  textScale: number;
  /** 장식 정도 0 없음 · 1 보통 · 2 많이 */
  decor: number;
  /** AI 사진 느낌 (실사·일러스트·애니·3D·수채화, auto = 스타일 그대로) */
  look: PhotoLook;
};
