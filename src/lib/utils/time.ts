/**
 * 날짜·시간 도우미.
 *
 * 저장 규칙 (docs/ARCHITECTURE.md "데이터 모델" 참고)
 * - 시각(언제 만들었나 등)은 ISO 문자열(UTC)로 저장한다. 예: "2026-10-16T01:23:45.000Z"
 * - 날짜(이벤트 시작일 등)는 "YYYY-MM-DD" 문자열로 저장한다.
 * - "이번 달", "오늘" 같은 구분은 한국 시간(KST, UTC+9) 기준이다.
 */

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 지금 시각을 ISO 문자열로. */
export function nowIso(): string {
  return new Date().toISOString();
}

/** 한국 시간 기준 "YYYY-MM-DD". */
export function kstDate(date: Date = new Date()): string {
  return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 한국 시간 기준 "YYYY-MM". */
export function kstYearMonth(date: Date = new Date()): string {
  return kstDate(date).slice(0, 7);
}

/** "YYYY-MM" 다음 달. 예: "2026-12" → "2027-01" */
export function nextYearMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/**
 * 한국 시간으로 그 달의 시작~다음 달 시작을 UTC ISO 문자열로 돌려준다.
 * Firestore 에서 createdAt >= start && createdAt < end 로 한 달치를 셀 때 쓴다.
 */
export function kstMonthRange(yearMonth: string): { start: string; end: string } {
  const start = new Date(`${yearMonth}-01T00:00:00+09:00`).toISOString();
  const end = new Date(`${nextYearMonth(yearMonth)}-01T00:00:00+09:00`).toISOString();
  return { start, end };
}

/** 한국 시간으로 그 날의 시작~다음 날 시작 (UTC ISO). */
export function kstDayRange(date: string): { start: string; end: string } {
  const startMs = new Date(`${date}T00:00:00+09:00`).getTime();
  return {
    start: new Date(startMs).toISOString(),
    end: new Date(startMs + 24 * 60 * 60 * 1000).toISOString(),
  };
}

/** 화면 표시용: "2026년 10월 16일" */
export function formatKoreanDate(isoOrDate: string): string {
  const d = isoOrDate.length === 10 ? isoOrDate : kstDate(new Date(isoOrDate));
  const [y, m, day] = d.split("-").map(Number);
  return `${y}년 ${m}월 ${day}일`;
}

/** "YYYY-MM-DD" 에 날짜 더하기. 예: addDays("2026-10-30", 3) → "2026-11-02" */
export function addDays(date: string, days: number): string {
  const ms = new Date(`${date}T00:00:00Z`).getTime() + days * 24 * 60 * 60 * 1000;
  return new Date(ms).toISOString().slice(0, 10);
}
