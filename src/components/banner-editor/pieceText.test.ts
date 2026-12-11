import { describe, expect, it } from "vitest";
import { swapField } from "./pieceText";

describe("pieceText", () => {
  it("주문 칸 값도 바꾼 글에 맞춤: 같은 줄 · 줄 안의 값, 못 찾으면 그대로", () => {
    const changes = [{ old: "점심 정식\n7,000원", now: "점심 정식\n6,500원" }];
    expect(swapField("7,000원", changes)).toBe("6,500원");
    expect(swapField("7,000원", [{ old: "점심 특가 7,000원", now: "점심 특가 6,500원" }])).toBe(
      "6,500원",
    );
    expect(swapField("솥골식당", changes)).toBe("솥골식당");
    expect(swapField("", changes)).toBe("");
  });
});
