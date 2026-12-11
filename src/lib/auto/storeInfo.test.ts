import { describe, expect, it } from "vitest";
import { parseStores, STORES_MAX, storeLine } from "./storeInfo";

describe("매장 목록 붙여 넣기", () => {
  it("슬래시 · 탭 · 쉼표로 나눈 이름 / 전화 / 주소", () => {
    expect(
      parseStores(
        "서면점 / 051-000-0000 / 부산 부산진구 서면로 1\n해운대점\t051-111-1111\t부산 해운대구 1\n김해점, 055-222-2222, 김해시 내외동 3",
      ),
    ).toEqual([
      { name: "서면점", phone: "051-000-0000", address: "부산 부산진구 서면로 1" },
      { name: "해운대점", phone: "051-111-1111", address: "부산 해운대구 1" },
      { name: "김해점", phone: "055-222-2222", address: "김해시 내외동 3" },
    ]);
  });
  it("빈 줄 · 이름 없는 줄은 빼고, 이름만 있어도 됨", () => {
    expect(parseStores("\n  \n / 010 / 주소\n덕천점")).toEqual([
      { name: "덕천점", phone: "", address: "" },
    ]);
  });
  it(`${STORES_MAX}곳까지`, () =>
    expect(parseStores(Array.from({ length: 40 }, (_, i) => `점${i}`).join("\n"))).toHaveLength(
      STORES_MAX,
    ));
  it("둘째 줄은 있는 것만", () => {
    expect(storeLine({ phone: "051-000-0000", address: "" })).toBe("051-000-0000");
    expect(storeLine({ phone: "", address: "" })).toBe("");
  });
});
