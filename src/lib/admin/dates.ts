import { z } from "zod";
import { nextYearMonth } from "@/lib/utils/time";

/**
 * 날짜·연월 도우미 (순수 함수).
 * 저장 형식: 날짜 "YYYY-MM-DD", 연월 "YYYY-MM" (한국 시간 기준으로 고른 값).
 */

/** "2026-02-30" 처럼 달력에 없는 날은 false */
export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isRealYearMonth(value: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(value)) return false;
  const month = Number(value.slice(5, 7));
  const year = Number(value.slice(0, 4));
  return month >= 1 && month <= 12 && year >= 2000 && year <= 2100;
}

/** 날짜 칸: "YYYY-MM-DD" + 달력에 있는 날 + 2000~2100년 */
export const dateField = z
  .string()
  .refine((v) => isRealDate(v) && v >= "2000-01-01" && v <= "2100-12-31", "날짜를 다시 확인해 주세요.");

export const yearMonthField = z.string().refine(isRealYearMonth, "연월을 다시 확인해 주세요.");

/** "YYYY-MM" 전달. 예: "2027-01" → "2026-12" */
export function prevYearMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/** 월간 화면에서 고를 수 있는 달: 지난 두 달, 이번 달, 다음 달 */
export function monthOptions(currentYearMonth: string): string[] {
  const prev = prevYearMonth(currentYearMonth);
  return [prevYearMonth(prev), prev, currentYearMonth, nextYearMonth(currentYearMonth)];
}

/** 화면 표시: "2026-11" → "2026년 11월" */
export function formatYearMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  return `${y}년 ${m}월`;
}

/** 짧은 날짜: 올해면 "10월 16일", 아니면 "2025년 10월 16일" */
export function shortDate(date: string, today: string): string {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  return date.slice(0, 4) === today.slice(0, 4) ? `${m}월 ${d}일` : `${y}년 ${m}월 ${d}일`;
}

/** 다음 방문까지: "오늘", "3일 뒤", "2일 지남" */
export function relativeDay(date: string, today: string): string {
  const diff = daysBetween(today, date);
  if (diff === 0) return "오늘";
  return diff > 0 ? `${diff}일 뒤` : `${-diff}일 지남`;
}

/** 두 날짜("YYYY-MM-DD") 사이의 날 수 (b - a) */
export function daysBetween(a: string, b: string): number {
  const ms = new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime();
  return Math.round(ms / (24 * 60 * 60 * 1000));
}
