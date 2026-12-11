import { describe, expect, it } from "vitest";
import { cleanClient, clientWish } from "./clients";

describe("clients", () => {
  it("cleans and limits fields", () => {
    const c = cleanClient({
      name: "  모모카페 ",
      phone: 3 as unknown as string,
      colors: "x".repeat(100),
    });
    expect(c.name).toBe("모모카페");
    expect(c.phone).toBe("");
    expect(c.colors.length).toBe(60);
  });
  it("builds wish from colors and tone", () => {
    expect(clientWish({ colors: "남색, 크림", tone: "단정하게" })).toBe(
      "대표 색 남색, 크림, 느낌 단정하게",
    );
    expect(clientWish({ colors: "", tone: "" })).toBe("");
  });
});

import { parseMenu, withMenuPrices } from "./clients";

describe("client menu", () => {
  const items = parseMenu("딸기 라떼 6,500원\n아메리카노 - 4,000 원\n시즌 한정\n");
  it("parses name and price per line", () => {
    expect(items).toEqual([
      { name: "딸기 라떼", price: "6,500원" },
      { name: "아메리카노", price: "4,000원" },
    ]);
  });
  it("adds the price of a mentioned menu", () => {
    expect(withMenuPrices("딸기라떼 신메뉴 포스터 만들어 줘", items)).toBe(
      "딸기라떼 신메뉴 포스터 만들어 줘\n딸기 라떼 6,500원",
    );
  });
  it("keeps text that already has a price or no menu", () => {
    expect(withMenuPrices("딸기 라떼 5,900원 포스터", items)).toBe("딸기 라떼 5,900원 포스터");
    expect(withMenuPrices("연말 휴무 안내", items)).toBe("연말 휴무 안내");
  });
});
