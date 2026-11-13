/**
 * 나라·언어 설정 (2026-11-13 사용자 결정 "한국 먼저, 이후 해외 확장").
 * 지금은 한국만 쓴다. 나라를 늘릴 때는 여기에 한 칸을 더하고 format.ts 에 그 나라 형식을 더한다.
 */

export const COUNTRIES = ["KR"] as const;
export type Country = (typeof COUNTRIES)[number];

export const LANGUAGES = ["ko"] as const;
export type Language = (typeof LANGUAGES)[number];

export type LocaleInfo = {
  country: Country;
  language: Language;
  currency: "KRW";
  /** 날짜 계산(오늘이 언제인지)에 쓰는 시간대 */
  timeZone: string;
};

export const LOCALES: Record<Country, LocaleInfo> = {
  KR: { country: "KR", language: "ko", currency: "KRW", timeZone: "Asia/Seoul" },
};

/** 지금 가게에 넣는 기본값 (한국·한국어 고정) */
export const DEFAULT_COUNTRY: Country = "KR";
export const DEFAULT_LANGUAGE: Language = "ko";
