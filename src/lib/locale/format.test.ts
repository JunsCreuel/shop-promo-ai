import { describe, expect, it } from "vitest";
import { formatDateTime, todayIn } from "./format";

describe("한국 형식 함수", () => {
  it("오늘 날짜는 한국 시간 기준", () => {
    // 한국 시간 2026-11-13 00:30 = UTC 2026-11-12 15:30
    expect(todayIn("KR", new Date("2026-11-12T15:30:00Z"))).toBe("2026-11-13");
    expect(todayIn("KR", new Date("2026-11-12T14:30:00Z"))).toBe("2026-11-12");
  });
});

describe("날짜·시간 표시 (2026-11-19 내 디자인 날짜가 서버 시간 UTC 로 보이던 것)", () => {
  it("한국 시간으로 보여 준다 (UTC 08:33 → 오후 05:33)", () => {
    const s = formatDateTime("2026-11-19T08:33:00.000Z");
    expect(s).toContain("11월 19일");
    expect(s).toContain("오후 05:33");
  });
  it("날짜를 넘기는 시간도 한국 날짜로 (UTC 11/18 20:00 → 11/19 오전 5시)", () => {
    expect(formatDateTime("2026-11-18T20:00:00.000Z")).toContain("11월 19일");
  });
  it("빈 값·잘못된 값은 빈 글", () => {
    expect(formatDateTime("")).toBe("");
    expect(formatDateTime("not-a-date")).toBe("");
  });
});
