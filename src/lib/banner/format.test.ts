import { describe, expect, it } from "vitest";
import { formatBannerDate, formatBannerPeriod, isRealDate, weekdayOf } from "./format";

describe("배너 날짜", () => {
  it("없는 날짜는 거른다", () => {
    expect(isRealDate("2026-02-29")).toBe(false);
    expect(isRealDate("2028-02-29")).toBe(true);
    expect(isRealDate("2026-13-01")).toBe(false);
    expect(isRealDate("2026-1-1")).toBe(false);
  });
  it("요일", () => {
    expect(weekdayOf("2026-10-16")).toBe("금");
    expect(weekdayOf("bad")).toBe("");
  });
  it("올해면 연도를 빼고, 아니면 붙인다", () => {
    expect(formatBannerDate("2026-10-27", 2026)).toBe("10월 27일(화)");
    expect(formatBannerDate("2027-01-03", 2026)).toBe("2027년 1월 3일(일)");
  });
  it("기간", () => {
    expect(formatBannerPeriod("2026-10-01", "2026-11-30", 2026)).toBe("10월 1일(목) ~ 11월 30일(월)");
    expect(formatBannerPeriod("2026-12-20", "2027-01-05", 2026)).toBe("2026년 12월 20일(일) ~ 2027년 1월 5일(화)");
    expect(formatBannerPeriod("2026-10-26", "2026-10-26", 2026)).toBe("10월 26일(월)");
    expect(formatBannerPeriod("2026-11-01", null, 2026)).toBe("11월 1일(일)부터");
    expect(formatBannerPeriod(null, "2026-11-01", 2026)).toBe("11월 1일(일)까지");
    expect(formatBannerPeriod(null, null, 2026)).toBe("");
  });
});
