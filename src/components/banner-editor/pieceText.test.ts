import { describe, expect, it } from "vitest";
import { fontForStyle, fontSizeFor, inkOf, isPieceStyle, replaceTexts, swapField, textWidthFor, weightFor } from "./pieceText";

// P-025 ③ 그림 속 글자 → 고칠 수 있는 글자 층
describe("pieceText", () => {
  it("글씨 모양 → 가장 가까운 우리 글꼴", () => {
    expect(fontForStyle("serif")).toBe("serif");
    expect(fontForStyle("bold")).toBe("heavy");
    expect(fontForStyle("hand")).toBe("pen");
    expect(fontForStyle(undefined)).toBe("sans");
    expect(isPieceStyle("round")).toBe(true);
    expect(isPieceStyle("comic")).toBe(false);
  });

  it("상자 높이 · 줄 수 → 글자 크기", () => {
    expect(fontSizeFor(95, 1)).toBe(100);
    // 두 줄: 100 × (1.15 + 0.95) = 210
    expect(fontSizeFor(210, 2)).toBe(100);
  });

  it("폭 어림: 한글은 한 자 = 글자 크기", () => {
    expect(textWidthFor("가격", 100)).toBe(200);
    // "조금 더 긴 줄" = 한글 5자 + 띄어쓰기 3 × 0.3
    expect(textWidthFor("짧게\n조금 더 긴 줄", 10)).toBe(59);
  });

  it("글자색 = 가장 많은 불투명 색, 투명은 셈에서 빼고 비율은 상자 전체로", () => {
    // 빨강 6 · 검정(테두리) 2 · 투명 2
    const px: number[] = [];
    for (let i = 0; i < 6; i++) px.push(230, 30, 40, 255);
    for (let i = 0; i < 2; i++) px.push(10, 10, 10, 255);
    for (let i = 0; i < 2; i++) px.push(0, 0, 0, 0);
    const ink = inkOf(px);
    expect(ink.color).toBe("#e61e28");
    expect(ink.density).toBeCloseTo(0.8);
    expect(weightFor(0.45)).toBe("800");
    expect(weightFor(0.3)).toBe("700");
    expect(weightFor(0.1)).toBe("400");
  });

  it("다시 그릴 글: 조각 글이 그린 글 두 줄이면 그 두 줄을 바꿈", () => {
    const r = replaceTexts(["솥골식당", "점심 정식", "7,000원"], [{ old: "솥골식당\n점심 정식", now: "솥골식당\n저녁 정식" }]);
    expect(r).toEqual({ texts: ["솥골식당", "저녁 정식", "7,000원"], missed: 0 });
  });

  it("다시 그릴 글: 조각 글이 한 줄 안에 있으면 그 부분만", () => {
    expect(replaceTexts(["점심 특가 7,000원", "솥골식당"], [{ old: "7,000원", now: "6,500원" }]).texts).toEqual(["점심 특가 6,500원", "솥골식당"]);
  });

  it("주문 칸 값도 바꾼 글에 맞춤: 같은 줄 · 줄 안의 값, 못 찾으면 그대로", () => {
    const changes = [{ old: "점심 정식\n7,000원", now: "점심 정식\n6,500원" }];
    expect(swapField("7,000원", changes)).toBe("6,500원");
    expect(swapField("7,000원", [{ old: "점심 특가 7,000원", now: "점심 특가 6,500원" }])).toBe("6,500원");
    expect(swapField("솥골식당", changes)).toBe("솥골식당");
    expect(swapField("", changes)).toBe("");
  });

  it("다시 그릴 글: 못 찾은 조각은 넣지 않고 세기만, 안 바뀐 조각은 그대로", () => {
    expect(replaceTexts(["솥골식당"], [{ old: "없는 글", now: "새 글" }, { old: "솥골식당", now: "솥골 식당" }])).toEqual({ texts: ["솥골식당"], missed: 1 });
  });
});
