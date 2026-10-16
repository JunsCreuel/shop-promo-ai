/**
 * 배너에 그리는 숫자(날짜·가격·소요 시간) 표시 (순수 함수).
 * 숫자는 AI 가 쓰지 않고 템플릿이 가게 데이터에서 직접 그린다 (engine-prompts.md "설계 원칙").
 */

import { formatDuration, formatWon } from "@/lib/utils/won";
import { formatKoreanDate } from "@/lib/utils/time";

export { formatDuration, formatWon };

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** "YYYY-MM-DD" 가 실제로 있는 날짜인지 (예: 2026-02-31 은 아님) */
export function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return utc.getUTCFullYear() === y && utc.getUTCMonth() === m - 1 && utc.getUTCDate() === d;
}

/** 요일 한 글자. 예: "2026-10-27" → "화" (날짜가 틀리면 "") */
export function weekdayOf(date: string): string {
  if (!isRealDate(date)) return "";
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/**
 * 배너용 날짜. 예: "10월 27일(화)", 올해가 아니면 "2027년 1월 3일(일)".
 * @param thisYear 올해 (한국 시간). 같은 해면 연도를 뺀다.
 */
export function formatBannerDate(date: string, thisYear: number): string {
  if (!isRealDate(date)) return "";
  const full = formatKoreanDate(date); // "2026년 10월 27일"
  const year = Number(date.slice(0, 4));
  const text = year === thisYear ? full.replace(/^\d+년 /, "") : full;
  return `${text}(${weekdayOf(date)})`;
}

/**
 * 기간 표시. 예: "10월 1일(목) ~ 11월 30일(월)", 시작만 있으면 "10월 1일(목)부터".
 * 둘 다 없으면 "".
 */
export function formatBannerPeriod(start: string | null, end: string | null, thisYear: number): string {
  const startOk = start !== null && isRealDate(start);
  const endOk = end !== null && isRealDate(end);
  // 두 날짜의 해가 다르면 둘 다 연도를 붙인다 (헷갈리지 않게). -1 은 어느 해와도 같지 않다.
  const crossYear = startOk && endOk && start.slice(0, 4) !== end.slice(0, 4);
  const fmt = (date: string) => formatBannerDate(date, crossYear ? -1 : thisYear);

  if (startOk && endOk) return start === end ? fmt(start) : `${fmt(start)} ~ ${fmt(end)}`;
  if (startOk) return `${fmt(start)}부터`;
  if (endOk) return `${fmt(end)}까지`;
  return "";
}
