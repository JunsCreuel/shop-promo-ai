import { describe, expect, it } from "vitest";
import { extractorFor } from "./extract";
import { discountPercent, formatDateTime, formatDuration, regionOf, formatPeriod, formatPhone, formatPrice, isIsoDate, parsePhone, parsePrice, priceInputValue, todayIn } from "./format";

describe("한국 형식 함수", () => {
  it("가격", () => {
    expect(parsePrice("39,000")).toBe(39000);
    expect(parsePrice("39000원")).toBe(39000);
    expect(parsePrice(" 9 900 ")).toBe(9900);
    expect(parsePrice("3.9만")).toBeNull();
    expect(parsePrice("")).toBeNull();
    expect(formatPrice(39000)).toBe("39,000원");
    expect(formatPrice(1200000)).toBe("1,200,000원");
    expect(formatPrice(0)).toBe("무료");
    expect(priceInputValue("0039000a")).toBe("39,000");
    expect(priceInputValue("")).toBe("");
  });

  it("할인율은 반올림한 정수, 할인이 아니면 없음", () => {
    expect(discountPercent(70000, 39000)).toBe(44);
    expect(discountPercent(80000, 49000)).toBe(39);
    expect(discountPercent(15000, 9900)).toBe(34);
    expect(discountPercent(50000, 0)).toBe(100);
    expect(discountPercent(null, 9900)).toBeNull();
    expect(discountPercent(10000, 10000)).toBeNull();
  });

  it("전화번호", () => {
    expect(formatPhone(parsePhone("01012345678")!)).toBe("010-1234-5678");
    expect(formatPhone(parsePhone("02-123-4567")!)).toBe("02-123-4567");
    expect(formatPhone(parsePhone("0212345678")!)).toBe("02-1234-5678");
    expect(formatPhone(parsePhone("051 765 4321")!)).toBe("051-765-4321");
    expect(formatPhone(parsePhone("15881234")!)).toBe("1588-1234");
    expect(formatPhone(parsePhone("050512345678")!)).toBe("0505-1234-5678");
    expect(formatPhone(parsePhone("+82 10-1234-5678")!)).toBe("010-1234-5678");
    expect(parsePhone("010-1234")).toBeNull();
    expect(parsePhone("099-123-4567")).toBeNull();
  });

  it("날짜·기간", () => {
    expect(isIsoDate("2026-11-30")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2026/11/30")).toBe(false);
    expect(formatPeriod(null, "2026-11-30")).toBe("11월 30일(월)까지");
    expect(formatPeriod("2026-11-01", "2026-11-30")).toBe("11월 1일(일) ~ 11월 30일(월)");
    expect(formatPeriod("2026-12-20", "2027-01-10")).toBe("2026년 12월 20일(일) ~ 2027년 1월 10일(일)");
  });

  it("오늘 날짜는 한국 시간 기준", () => {
    // 한국 시간 2026-11-13 00:30 = UTC 2026-11-12 15:30
    expect(todayIn("KR", new Date("2026-11-12T15:30:00Z"))).toBe("2026-11-13");
    expect(todayIn("KR", new Date("2026-11-12T14:30:00Z"))).toBe("2026-11-12");
  });

  it("지역·소요 시간 (2.1)", () => {
    expect([regionOf("부산광역시 남구 용호로 100"), regionOf("서울 마포구 망원로 12"), regionOf("경상남도 창원시 성산구"), regionOf("전북특별자치도 전주시"), regionOf("")]).toEqual(["부산 남구", "서울 마포구", "경남 창원시", "전북 전주시", null]);
    expect(formatDuration(60)).toBe("60분");
  });

  it("문구에서 소요 시간·횟수를 숫자로 뽑는다 (2.1)", () => {
    const ex = extractorFor("KR");
    expect(ex.durations("60분 관리 · 1시간 30분 코스 · 1시간 · 3분의 1")).toEqual([90, 60, 60]);
    expect(ex.counts("1인 1회 · 4가지 · 3단계 · 2번 · 12번지 · 3번길")).toEqual([1, 4, 3, 2]);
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
