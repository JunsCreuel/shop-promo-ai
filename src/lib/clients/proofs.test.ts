import { describe, expect, it } from "vitest";
import { applyMenu, changeLines, cleanChange, won } from "./proofs";

describe("proofs · shop change", () => {
  it("formats won", () => {
    expect(won(6000)).toBe("6,000원");
    expect(won(12500)).toBe("12,500원");
  });
  it("cleans model output", () => {
    expect(
      cleanChange({
        menu: [
          { name: "딸기 라떼", price: 6000 },
          { name: "", price: 1 },
        ],
        phone: "",
        address: "",
      }),
    ).toEqual({ menu: [{ name: "딸기 라떼", price: 6000 }] });
    expect(cleanChange({ menu: [], phone: "010-1234-5678", address: "x" })).toEqual({
      phone: "010-1234-5678",
    });
    expect(cleanChange({ menu: [], phone: "", address: "" })).toBeNull();
  });
  it("updates an existing menu line or adds a new one", () => {
    const menu = "아메리카노 4,000원\n딸기라떼 6,500원";
    expect(applyMenu(menu, [{ name: "딸기 라떼", price: 6000 }])).toBe(
      "아메리카노 4,000원\n딸기라떼 6,000원",
    );
    expect(applyMenu(menu, [{ name: "크리스마스 케이크", price: 32000 }])).toBe(
      `${menu}\n크리스마스 케이크 32,000원`,
    );
  });
  it("lists change lines", () => {
    expect(changeLines({ menu: [{ name: "라떼", price: 5000 }], phone: "051-000-0000" })).toEqual([
      "라떼 5,000원",
      "전화 051-000-0000",
    ]);
  });
});
