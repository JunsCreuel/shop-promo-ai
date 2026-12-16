import { describe, expect, it } from "vitest";
import { joinDips } from "./mixSound";

describe("촬영 소리 아래 음악", () => {
  it("소리 나는 장면이 이어지면 한 구간으로 묶고, 떨어진 장면은 따로 둔다", () => {
    expect(joinDips([{ from: 3, to: 5 }, { from: 0, to: 3 }, { from: 7, to: 9 }])).toEqual([{ from: 0, to: 5 }, { from: 7, to: 9 }]);
  });
});
