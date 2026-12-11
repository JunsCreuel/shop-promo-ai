import { describe, expect, it } from "vitest";
import { menuHandoffQuery, readMenuHandoff } from "./handoff";

/** 2026-11-25 컨설팅 P0-2 재현: 카페 → 소금길 빵집 → 아메리카노 4,500원 → 메뉴판 */
describe("주문서 → 메뉴판 넘기기", () => {
  it("상호·업종·메뉴가 그대로 넘어간다", () => {
    const q = new URLSearchParams(
      menuHandoffQuery({
        kind: "cafe",
        shop: "소금길 빵집",
        menus: [
          { name: "아메리카노", price: "4500" },
          { name: "", price: "" },
        ],
      }),
    );
    expect(readMenuHandoff(Object.fromEntries(q))).toEqual({
      kind: "cafe",
      shop: "소금길 빵집",
      menus: [{ name: "아메리카노", price: "4500" }],
    });
  });

  it("구분 기호가 들어간 이름도 깨지지 않는다", () => {
    const q = new URLSearchParams(
      menuHandoffQuery({
        kind: "food",
        shop: "골목|솥",
        menus: [{ name: "감자;닭볶음탕", price: "29000" }],
      }),
    );
    expect(readMenuHandoff(Object.fromEntries(q))?.menus).toEqual([
      { name: "감자 닭볶음탕", price: "29000" },
    ]);
  });

  it("아무것도 없으면 null (그냥 메뉴판으로 왔을 때)", () => {
    expect(readMenuHandoff({})).toBeNull();
  });
});
