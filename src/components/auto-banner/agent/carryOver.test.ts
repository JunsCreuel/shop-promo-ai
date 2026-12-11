import { describe, expect, it } from "vitest";
import { carryFrom, mergeCarry, priceText, rebind, syncContent } from "./carryOver";
import { formFor, situationById } from "../situations";

const form = (id: string) => formFor(situationById(id), situationById(id)?.industry ?? "");
const emptyShop = { menus: [{ name: "", price: "" }], benefit: "", period: "" };

/** P-023 1단계 (2026-11-29 대표 "처음부터 메뉴 가격 떠서 가격을 적었어. 근데 나중에 … 또 가격 칸이 떠 있고"): 한 번 받은 값은 뒤 칸에 채워 둔다 */
describe("같은 것을 두 번 묻지 않기 (carryOver)", () => {
  it("예시 줄 틀로 빈칸 값을 읽는다: 메뉴 · 파는 가격 · 할인 · 인원", () => {
    expect(carryFrom("food-lunch", "평일 점심 김치찌개 정식 9,000원 → 7,000원")).toMatchObject({
      menuName: "점심 김치찌개 정식",
      price: "7000",
      priceText: "7,000원",
    });
    expect(carryFrom("food-new", "쯔유 오뎅탕 새로 나왔어요")).toEqual({
      menuName: "쯔유 오뎅탕",
      nameText: "쯔유 오뎅탕",
    });
    expect(carryFrom("food-sale", "쯔유 오뎅탕 첫 주 30% 할인")).toMatchObject({
      menuName: "쯔유 오뎅탕",
      benefit: "30% 할인",
    });
    // 대표가 본 경우: 메뉴 빈칸에 가격까지 적음 → 이름 · 가격으로 나눠 뒤 메뉴 칸에 (다시 묻지 않음)
    expect(carryFrom("food-new", "쯔유 오뎅탕 2,000원 새로 나왔어요")).toEqual({
      menuName: "쯔유 오뎅탕",
      nameText: "쯔유 오뎅탕",
      price: "2000",
      priceText: "2,000원",
    });
    expect(carryFrom("food-group", "회식 30명까지 예약 받아요")).toMatchObject({ people: "30명" });
  });

  it("틀과 다르게 적어도 글에 있는 가격 · 날짜 · 할인만 옮긴다 (지어 넣지 않음)", () => {
    expect(carryFrom("food-new", "쯔유 오뎅탕 2,000원 겨울 한정")).toMatchObject({
      menuName: "쯔유 오뎅탕",
      price: "2000",
      priceText: "2,000원",
    });
    expect(carryFrom("food-holiday", "12월 31일~1월 2일 쉬어요").date).toBe("12월 31일~1월 2일");
    expect(carryFrom(undefined, "오늘만 특별한 날")).toEqual({});
    // 가격 앞이 긴 문장이면 메뉴 이름으로 옮기지 않음
    expect(
      carryFrom(undefined, "저희 가게가 이번 겨울에 새로 준비한 메뉴 9,000원").menuName,
    ).toBeUndefined();
  });

  it("한 번 적은 가격이 다음 차례에 빈 가격 칸으로 다시 나오지 않는다", () => {
    const c = carryFrom("food-lunch", "평일 점심 김치찌개 정식 9,000원 → 7,000원");
    const m = mergeCarry(c, {}, emptyShop, {}, form("food-lunch"));
    expect(m.shop.menus?.[0]).toEqual({ name: "점심 김치찌개 정식", price: "7000" });
    // 채운 칸은 알릴 내용과 묶인다 (칸을 고치면 글도)
    expect(m.filled).toEqual(["name", "price"]);
  });

  it("손님이 이미 적은 칸은 건드리지 않고, 앞서 옮긴 값만 새 글로 바꾼다", () => {
    const f = form("food-lunch");
    const mine = { ...emptyShop, menus: [{ name: "제육 정식", price: "8000" }] };
    expect(
      mergeCarry({ menuName: "김치찌개 정식", price: "7000" }, {}, mine, {}, f).shop.menus,
    ).toBeUndefined();
    const prev = { menuName: "김치찌개 정식", price: "7000" };
    const moved = { ...emptyShop, menus: [{ name: "김치찌개 정식", price: "7000" }] };
    expect(
      mergeCarry({ menuName: "김치찌개 정식", price: "6500" }, prev, moved, {}, f).shop.menus?.[0]
        .price,
    ).toBe("6500");
  });

  it("날짜는 그 상황의 날짜 칸(쉬는 날 · 오픈 날짜)으로 — 칸이 채워지면 그 차례를 다시 묻지 않음", () => {
    const m = mergeCarry({ date: "12월 24일~26일" }, {}, emptyShop, {}, form("food-holiday"));
    expect(m.extra?.off).toBe("12월 24일~26일");
    expect(
      mergeCarry({ people: "30명" }, {}, emptyShop, {}, form("food-group")).extra?.people,
    ).toBe("30명");
    // 날짜 칸이 없고 혜택·기간 칸이 있으면 기간으로
    expect(
      mergeCarry({ date: "12월 1일~7일" }, {}, emptyShop, {}, form("food-sale")).shop.period,
    ).toBe("12월 1일~7일");
  });

  it("칸을 고치면 알릴 내용의 같은 낱말도 바뀐다 (한 곳으로 묶기)", () => {
    expect(syncContent("평일 점심 정식 9,000원 → 7,000원", "7,000원", priceText("6500"))).toBe(
      "평일 점심 정식 9,000원 → 6,500원",
    );
    expect(syncContent("쯔유 오뎅탕 새로 나왔어요", "쯔유 오뎅탕", "어묵탕")).toBe(
      "어묵탕 새로 나왔어요",
    );
    expect(syncContent("글에 없는 값", "7,000원", "6,500원")).toBe("글에 없는 값");
    expect(priceText("8500")).toBe("8,500원");
  });
});

/** P-029 A 2 · 4 (2026-12-01 손님 시험) */
describe("할인 금액 · 칸을 고칠 때 글도 (P-029 A)", () => {
  it("'N원 할인 · 쿠폰 · 적립'은 파는 가격이 아니라 혜택", () => {
    const c = carryFrom(undefined, "김치찌개 9,000원 3,000원 할인");
    expect(c).toMatchObject({
      menuName: "김치찌개",
      price: "9000",
      priceText: "9,000원",
      benefit: "3,000원 할인",
    });
    expect(carryFrom(undefined, "아메리카노 2,000원 할인 쿠폰")).toMatchObject({
      benefit: "2,000원 할인 쿠폰",
    });
    expect(carryFrom(undefined, "아메리카노 2,000원 할인 쿠폰").price).toBeUndefined();
    expect(carryFrom(undefined, "5,000원 적립").price).toBeUndefined();
  });

  it("가격 칸을 한 글자씩 고쳐도(8,000 → 7,500) 글의 가격이 따라간다", () => {
    let content = "김치찌개 8,000원 새로 나왔어요";
    let b: { value: string; text: string } | undefined = { value: "8000", text: "8,000원" };
    let cur = "8000";
    for (const v of ["800", "80", "8", "", "7", "75", "750", "7500"]) {
      const r = rebind(b, cur, v, content, priceText);
      content = r.content;
      b = r.bound;
      cur = v;
    }
    expect(content).toBe("김치찌개 7,500원 새로 나왔어요");
  });
});
