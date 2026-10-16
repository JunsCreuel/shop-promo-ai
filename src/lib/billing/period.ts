import { kstDate, kstDayRange } from "@/lib/utils/time";
import { GRACE_PERIOD_DAYS, RETRY_AFTER_DAYS } from "./policy";

/**
 * 결제 기간·재시도 날짜 계산 (순수 함수).
 * 저장은 ISO 시각(UTC), "며칠", "몇 월"은 한국 시간 기준이다.
 */

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 한국 달력으로 n달 뒤 같은 날 같은 시각.
 * 그 달에 같은 날이 없으면 그 달의 마지막 날로 맞춘다. 예: 1월 31일 → 2월 28일
 */
export function addMonthsKst(iso: string, months: number): string {
  // KST 벽시계 시각을 UTC 필드로 읽기 위해 9시간을 더한다
  const wall = new Date(new Date(iso).getTime() + KST_OFFSET_MS);
  const monthIndex = wall.getUTCMonth() + months;
  const year = wall.getUTCFullYear() + Math.floor(monthIndex / 12);
  const month = ((monthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(wall.getUTCDate(), lastDay);
  const wallMs = Date.UTC(
    year,
    month,
    day,
    wall.getUTCHours(),
    wall.getUTCMinutes(),
    wall.getUTCSeconds(),
    wall.getUTCMilliseconds(),
  );
  return new Date(wallMs - KST_OFFSET_MS).toISOString();
}

export function addDaysIso(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * DAY_MS).toISOString();
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

/** 오늘(한국 시간)이 끝나는 시각. 결제일이 "오늘"인 구독까지 고를 때 쓴다. */
export function endOfKstDay(now: Date): string {
  return kstDayRange(kstDate(now)).end;
}

/** "YYYY-MM-DD"(한국 날짜) 그 날이 끝나는 시각 = 다음 날 0시 (한국 시간) */
export function endOfKstDate(date: string): string {
  return kstDayRange(date).end;
}

/** 유예 기간이 끝나는 시각 */
export function graceEndsAt(pastDueSince: string): string {
  return addDaysIso(pastDueSince, GRACE_PERIOD_DAYS);
}

/** 유예 기간이 끝났는지. 날짜(한국 시간)로 비교한다 → 예약 작업이 몇 초 일찍 돌아도 같은 날이면 끝난 것. */
export function isGraceOver(pastDueSince: string, now: Date): boolean {
  return kstDate(now) >= kstDate(new Date(graceEndsAt(pastDueSince)));
}

/**
 * 결제가 거절된 뒤 다음에 다시 시도할 시각.
 * declines = 이번 기간에 거절된 횟수 (1 이상). 재시도 날짜를 다 쓰면 유예 기간 끝 → 그날 해지.
 */
export function nextRetryAt(pastDueSince: string, declines: number): string {
  const offset = RETRY_AFTER_DAYS[declines - 1];
  if (offset === undefined || offset >= GRACE_PERIOD_DAYS) return graceEndsAt(pastDueSince);
  return addDaysIso(pastDueSince, offset);
}

/** 이 시각이 지났는지 */
export function isPast(iso: string | null, now: Date): boolean {
  return iso !== null && new Date(iso).getTime() <= now.getTime();
}
