import { describe, expect, it } from "vitest";
import { formatDuration, formatWon } from "./won";
import {
  addDays,
  formatKoreanDate,
  kstDate,
  kstDayRange,
  kstMonthRange,
  kstYearMonth,
  nextYearMonth,
} from "./time";

describe("한국 시간 날짜", () => {
  it("UTC 15시는 한국 시간으로 다음 날", () => {
    const d = new Date("2026-10-31T15:30:00Z");
    expect(kstDate(d)).toBe("2026-11-01");
    expect(kstYearMonth(d)).toBe("2026-11");
  });
  it("다음 달", () => {
    expect(nextYearMonth("2026-12")).toBe("2027-01");
    expect(nextYearMonth("2026-01")).toBe("2026-02");
  });
  it("한 달 범위는 한국 시간 1일 0시부터", () => {
    expect(kstMonthRange("2026-11")).toEqual({
      start: "2026-10-31T15:00:00.000Z",
      end: "2026-11-30T15:00:00.000Z",
    });
  });
  it("하루 범위", () => {
    expect(kstDayRange("2026-10-16")).toEqual({
      start: "2026-10-15T15:00:00.000Z",
      end: "2026-10-16T15:00:00.000Z",
    });
  });
  it("날짜 더하기", () => {
    expect(addDays("2026-10-30", 3)).toBe("2026-11-02");
  });
  it("표시용 날짜", () => {
    expect(formatKoreanDate("2026-10-16")).toBe("2026년 10월 16일");
  });
});

describe("가격·시간 표시", () => {
  it("원·분", () => {
    expect(formatWon(70000)).toBe("70,000원");
    expect(formatWon(null)).toBe("");
    expect(formatDuration(90)).toBe("1시간 30분");
    expect(formatDuration(60)).toBe("1시간");
    expect(formatDuration(50)).toBe("50분");
  });
});
