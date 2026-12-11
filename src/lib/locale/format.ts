import { LOCALES, type Country } from "./locales";

/** 나라별 표기 (나라를 늘릴 때 여기에 한 칸 더한다) */
const INTL: Record<Country, string> = { KR: "ko-KR" };

/**
 * 날짜·시간 표시 "11월 19일 오후 05:33" (2026-11-19: 내 디자인 날짜가 서버 시간 UTC 로 보이던 것 — 서버에서 그리는 화면은 꼭 이걸로).
 * 빈 값·잘못된 값은 빈 글.
 */
export function formatDateTime(iso: string, country: Country = "KR"): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(INTL[country], {
    timeZone: LOCALES[country].timeZone,
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** 그 나라 시간으로 오늘 날짜 "YYYY-MM-DD" */
export function todayIn(country: Country = "KR", now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LOCALES[country].timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
