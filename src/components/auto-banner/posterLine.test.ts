import { describe, expect, it } from "vitest";
import { isSentence, toPosterLine } from "./posterLine";

/** P-026 (2026-11-29 대표 "포스터에는 문장을 넣지 마"): 문장 → 포스터 이름꼴. 디자인·UX팀과 포스터 디자인팀이 같이 쓰는 함수 */
describe("포스터 이름꼴 (toPosterLine)", () => {
  it.each([
    ["해물 순두부찌개 새로 나왔어요", "신메뉴 해물 순두부찌개"],
    ["쯔유 오뎅탕 2,000원 새로 나왔어요.", "신메뉴 쯔유 오뎅탕 2,000원"],
    ["11월 30일 새로 열어요", "11월 30일 오픈"],
    ["12월 1일 오픈합니다!", "12월 1일 오픈"],
    ["저녁 필라테스반 열어요", "저녁 필라테스반 개설"],
    ["12월 24일~26일 쉬어요", "12월 24일~26일 휴무"],
    ["회식 20명까지 예약 받아요", "회식 20명까지 예약 가능"],
    ["원두 200g 판매해요", "원두 200g 판매"],
    ["30일 챌린지 모집해요", "30일 챌린지 모집"],
    ["첫 방문 음료 드려요", "첫 방문 음료 증정"],
    ["오늘만 특가예요", "오늘만 특가"],
    ["신메뉴 첫 주 20% 할인해요", "신메뉴 첫 주 20% 할인"],
    ["가게를 2층으로 옮겨요", "가게를 2층으로 이전"],
  ])("%s → %s", (from, to) => {
    expect(toPosterLine(from)).toBe(to);
    expect(isSentence(toPosterLine(from))).toBe(false);
  });

  it("이미 이름꼴이거나 모르는 꼴은 그대로, 여러 줄은 줄마다", () => {
    expect(toPosterLine("평일 점심 정식 9,000원 → 8,000원")).toBe("평일 점심 정식 9,000원 → 8,000원");
    expect(toPosterLine("아메리카노 1+1")).toBe("아메리카노 1+1");
    expect(toPosterLine("해물 순두부찌개 새로 나왔어요\n12월 24일 쉬어요")).toBe("신메뉴 해물 순두부찌개\n12월 24일 휴무");
  });

  it("문장인지 알아본다 (글자 검사용)", () => {
    expect(isSentence("새로 나왔어요")).toBe(true);
    expect(isSentence("맛있습니다!")).toBe(true);
    expect(isSentence("신메뉴 해물 순두부찌개")).toBe(false);
  });
});
