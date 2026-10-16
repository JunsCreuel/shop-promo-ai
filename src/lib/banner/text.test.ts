import { describe, expect, it } from "vitest";
import { cleanLine, graphemeLength, numberTokens, sameNumberTokens } from "./text";

describe("글자 수 (그래핌)", () => {
  it("한글·공백·문장부호를 한 글자씩", () => {
    expect(graphemeLength("첫 방문, 이벤트!")).toBe(10);
  });
  it("이모지 하나는 한 글자", () => {
    expect(graphemeLength("👍🏻좋아요")).toBe(4);
  });
});

describe("한 줄로 정리", () => {
  it("줄바꿈·탭·제어 문자·방향 바꾸기 문자를 공백으로, 공백은 하나로", () => {
    expect(cleanLine("  첫\n방문\t이벤트‮  \u0007끝 ")).toBe("첫 방문 이벤트 끝");
  });
  it("폭 없는 공백도 지운다", () => {
    expect(cleanLine("첫​방문")).toBe("첫 방문");
  });
});

describe("숫자 대조 (P3-1)", () => {
  it("숫자 덩어리를 찾는다 (쉼표 있는 금액, 전각 숫자)", () => {
    expect(numberTokens("1인 1회, 10,000원 ２0%")).toEqual(["1", "1", "10,000", "20"]);
  });
  it("순서가 달라도 개수까지 같으면 true", () => {
    expect(sameNumberTokens("1인 1회, 20% 할인", "20% 할인·1인 1회")).toBe(true);
    expect(sameNumberTokens("1인 1회", "1인")).toBe(false);
    expect(sameNumberTokens("1인 1회", "1인 2회")).toBe(false);
  });
});
