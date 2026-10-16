import { describe, expect, it } from "vitest";
import { addMonthsKst, endOfKstDay, graceEndsAt, isGraceOver, nextRetryAt } from "./period";
import { firstOrderId, newCheckoutId, newCustomerKey, renewalOrderId, CUSTOMER_KEY_PATTERN, ORDER_ID_PATTERN } from "./ids";

describe("addMonthsKst (한국 달력으로 한 달 뒤)", () => {
  it("같은 날 같은 시각", () => {
    // 2026-10-16 15:00 KST
    expect(addMonthsKst("2026-10-16T06:00:00.000Z", 1)).toBe("2026-11-16T06:00:00.000Z");
  });
  it("그 달에 없는 날은 마지막 날로 (1월 31일 → 2월 28일)", () => {
    // 2027-01-31 10:00 KST = 01:00Z
    expect(addMonthsKst("2027-01-31T01:00:00.000Z", 1)).toBe("2027-02-28T01:00:00.000Z");
  });
  it("UTC 로는 전날이어도 한국 날짜 기준 (10월 31일 08:00 KST → 11월 30일 08:00 KST)", () => {
    // UTC 로 보면 10월 30일이지만 한국 날짜는 10월 31일 → 11월에는 31일이 없어서 30일
    expect(addMonthsKst("2026-10-30T23:00:00.000Z", 1)).toBe("2026-11-29T23:00:00.000Z");
  });
  it("12월 → 다음 해 1월", () => {
    expect(addMonthsKst("2026-12-15T00:00:00.000Z", 1)).toBe("2027-01-15T00:00:00.000Z");
  });
});

describe("재시도·유예 기간", () => {
  const since = "2026-11-16T01:00:00.000Z"; // 11/16 10:00 KST
  it("거절 횟수에 따라 1·3·5일 뒤, 그 뒤로는 유예 끝(7일)", () => {
    expect(nextRetryAt(since, 1)).toBe("2026-11-17T01:00:00.000Z");
    expect(nextRetryAt(since, 2)).toBe("2026-11-19T01:00:00.000Z");
    expect(nextRetryAt(since, 3)).toBe("2026-11-21T01:00:00.000Z");
    expect(nextRetryAt(since, 4)).toBe(graceEndsAt(since));
    expect(graceEndsAt(since)).toBe("2026-11-23T01:00:00.000Z");
  });
  it("유예 끝나는 날(한국 날짜)이 되면 끝난 것 — 몇 초 일찍 돌아도", () => {
    expect(isGraceOver(since, new Date("2026-11-22T14:00:00.000Z"))).toBe(false); // 11/22 23:00 KST
    expect(isGraceOver(since, new Date("2026-11-22T23:00:00.000Z"))).toBe(true); // 11/23 08:00 KST (끝나는 시각보다 2시간 이르지만 같은 날)
  });
  it("endOfKstDay: 한국 시간 오늘 자정", () => {
    expect(endOfKstDay(new Date("2026-10-16T01:00:00.000Z"))).toBe("2026-10-16T15:00:00.000Z");
  });
});

describe("id 만들기", () => {
  it("customerKey 는 무작위이고 토스 규칙(영문·숫자·-_=.@, 2~50자)에 맞다", () => {
    const a = newCustomerKey();
    const b = newCustomerKey();
    expect(a).not.toBe(b);
    expect(a).toMatch(CUSTOMER_KEY_PATTERN);
    expect(a.length).toBeLessThanOrEqual(50);
  });
  it("주문번호는 같은 입력이면 같은 값(멱등), 토스 규칙(6~64자)에 맞다", () => {
    const checkoutId = newCheckoutId();
    expect(firstOrderId(checkoutId, 1)).toBe(firstOrderId(checkoutId, 1));
    expect(firstOrderId(checkoutId, 1)).not.toBe(firstOrderId(checkoutId, 2));
    expect(firstOrderId(checkoutId, 1)).toMatch(ORDER_ID_PATTERN);
    const r = renewalOrderId(checkoutId, "2026-11-16T06:00:00.000Z", 1);
    expect(r).toBe(`r_${checkoutId}_20261116_1`);
    expect(r).toMatch(ORDER_ID_PATTERN);
  });
  it("seriesId 에 쓸 수 없는 글자가 있으면 해시로 바꾼다", () => {
    expect(renewalOrderId("가게/1", "2026-11-16T06:00:00.000Z", 1)).toMatch(ORDER_ID_PATTERN);
  });
});
