import { addDays, nextYearMonth } from "@/lib/utils/time";
import type { CalendarEntry } from "./types";

/**
 * 계절·기념일·주차 계산 (P3·P4·P6·P7 params 에 서버가 넣는 값).
 * engine-prompts.md P6: "기념일과 날짜(음력 명절 포함)는 서버가 계산해 넣는다."
 * 음력 명절(설날, 부처님오신날, 추석)은 Intl 의 한국 음력(dangi) 달력으로 계산한다.
 */

/** 월 → 계절. 3~5 봄, 6~8 여름, 9~11 가을, 12~2 겨울 */
export function seasonOf(month: number): string {
  if (month >= 3 && month <= 5) return "봄";
  if (month >= 6 && month <= 8) return "여름";
  if (month >= 9 && month <= 11) return "가을";
  return "겨울";
}

export function seasonOfDate(date: string): string {
  return seasonOf(Number(date.slice(5, 7)));
}

const FIXED: Array<{ md: string; name: string; kind: CalendarEntry["kind"] }> = [
  { md: "01-01", name: "새해 첫날", kind: "holiday" },
  { md: "02-14", name: "발렌타인데이", kind: "commerce" },
  { md: "03-01", name: "삼일절", kind: "holiday" },
  { md: "03-14", name: "화이트데이", kind: "commerce" },
  { md: "05-05", name: "어린이날", kind: "holiday" },
  { md: "05-08", name: "어버이날", kind: "commerce" },
  { md: "05-15", name: "스승의 날", kind: "commerce" },
  { md: "06-06", name: "현충일", kind: "holiday" },
  { md: "08-15", name: "광복절", kind: "holiday" },
  { md: "10-03", name: "개천절", kind: "holiday" },
  { md: "10-09", name: "한글날", kind: "holiday" },
  { md: "11-11", name: "빼빼로데이", kind: "commerce" },
  { md: "12-24", name: "크리스마스이브", kind: "commerce" },
  { md: "12-25", name: "크리스마스", kind: "holiday" },
];

/** 달마다 한 번 넣는 시즌 (그 달 1일 날짜로) */
const SEASONS: Record<number, string[]> = {
  1: ["새해 다짐 시즌"],
  2: ["졸업 시즌"],
  3: ["봄 환절기", "입학 시즌"],
  4: ["봄나들이 시즌"],
  5: ["웨딩 시즌"],
  6: ["초여름 자외선 시즌"],
  7: ["여름휴가 시즌"],
  8: ["늦여름 휴가 시즌"],
  9: ["가을 환절기"],
  10: ["웨딩 시즌"],
  11: ["연말 준비 시즌"],
  12: ["연말 모임 시즌"],
};

const LUNAR: Array<{ month: number; day: number; name: string }> = [
  { month: 1, day: 1, name: "설날" },
  { month: 4, day: 8, name: "부처님오신날" },
  { month: 8, day: 15, name: "추석" },
];

const dangi = new Intl.DateTimeFormat("ko-KR-u-ca-dangi", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" });

/** 그 날의 음력 (월, 일). 윤달이면 null */
function lunarOf(date: string): { month: number; day: number } | null {
  const parts = dangi.formatToParts(new Date(`${date}T12:00:00+09:00`));
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  if (!/^\d+$/.test(month) || !/^\d+$/.test(day)) return null;
  return { month: Number(month), day: Number(day) };
}

function daysInMonth(yearMonth: string): string[] {
  const days: string[] = [];
  let d = `${yearMonth}-01`;
  while (d.startsWith(yearMonth)) {
    days.push(d);
    d = addDays(d, 1);
  }
  return days;
}

/** 그 달의 기념일·시즌 목록 */
export function calendarForMonth(yearMonth: string): CalendarEntry[] {
  const month = Number(yearMonth.slice(5, 7));
  const entries: CalendarEntry[] = [];
  for (const s of SEASONS[month] ?? []) entries.push({ date: `${yearMonth}-01`, name: s, kind: "season" });
  for (const f of FIXED) if (f.md.startsWith(yearMonth.slice(5, 7))) entries.push({ date: `${yearMonth}-${f.md.slice(3)}`, name: f.name, kind: f.kind });
  for (const day of daysInMonth(yearMonth)) {
    const lunar = lunarOf(day);
    if (!lunar) continue;
    const found = LUNAR.find((l) => l.month === lunar.month && l.day === lunar.day);
    if (found) entries.push({ date: day, name: found.name, kind: "holiday" });
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

/** P6 calendar: 오늘이 있는 달부터 yearMonth 까지(최소 다음 달까지), 오늘 이후 항목만 */
export function calendarFor(today: string, yearMonth: string): CalendarEntry[] {
  const months: string[] = [];
  let ym = today.slice(0, 7);
  const last = yearMonth > nextYearMonth(today.slice(0, 7)) ? yearMonth : nextYearMonth(today.slice(0, 7));
  while (ym <= last && months.length < 4) {
    months.push(ym);
    ym = nextYearMonth(ym);
  }
  return months.flatMap(calendarForMonth).filter((e) => e.date >= today || e.kind === "season");
}

/** P7 calendarWeeks: 월요일 시작 주, 그 달 안으로 자른다 */
export function calendarWeeks(yearMonth: string): Array<{ weekIndex: number; startDate: string; endDate: string; holidays: string[] }> {
  const days = daysInMonth(yearMonth);
  const holidays = calendarForMonth(yearMonth).filter((e) => e.kind !== "season");
  const weeks: Array<{ weekIndex: number; startDate: string; endDate: string; holidays: string[] }> = [];
  let start = days[0];
  for (let i = 0; i < days.length; i += 1) {
    const day = days[i];
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = 일요일
    const isLast = i === days.length - 1;
    if (weekday === 0 || isLast) {
      weeks.push({
        weekIndex: weeks.length + 1,
        startDate: start,
        endDate: day,
        holidays: holidays.filter((h) => h.date >= start && h.date <= day).map((h) => h.name),
      });
      start = days[i + 1];
    }
  }
  return weeks;
}
