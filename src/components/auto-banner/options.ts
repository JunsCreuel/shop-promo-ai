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
  sizeId: string;
  /** 원하는 느낌 (2단계에서 AI 가 반영) */
  wish: string;
};
