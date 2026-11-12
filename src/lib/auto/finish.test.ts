import { describe, expect, it } from "vitest";
import { cleanPerson, finishPrompt, sameText } from "./finish";

/** 3D 마무리 렌더: 받은 그림에서 읽은 글자가 넣으라고 한 글과 같은지 대조 */
describe("마무리 렌더 글자 대조", () => {
  const want = ["가을 피부", "수분 충전", "20%"];

  it("그대로 읽히면 통과 (띄어쓰기·줄 나눔은 보지 않는다)", () => {
    expect(sameText(want, ["가을 피부", "수분 충전", "20%"])).toBe(true);
    expect(sameText(want, ["가을피부 수분충전", "20 %"])).toBe(true);
    expect(sameText(want, ["가을 피부", "수분", "충전", "20%"])).toBe(true);
  });

  it("한 글자라도 다르거나 빠지면 실패", () => {
    expect(sameText(want, ["가을 피부", "수분 충젼", "20%"])).toBe(false);
    expect(sameText(want, ["가을 피부", "수분 충전"])).toBe(false);
    expect(sameText(want, ["가을 피부", "수분 충?", "20%"])).toBe(false);
    expect(sameText(want, [])).toBe(false);
  });

  it("지시문은 넣을 글을 따옴표로 그대로 적고, 배경색을 바꾸지 말라고 한다", () => {
    const p = finishPrompt(want, "balloon", "skincare cream jar", "9:16");
    for (const t of want) expect(p).toContain(`"${t}"`);
    expect(p).toMatch(/Keep the background exactly/);
    expect(p).toMatch(/Do not add any other text/);
  });
});

describe("마무리 렌더 등장 인물", () => {
  it("인물이 없으면 사람을 넣지 말라고 하고, 소품을 다듬는다", () => {
    const p = finishPrompt(["가을 피부"], "balloon", "fitness");
    expect(p).toContain("people");
    expect(p).toContain("the fitness prop");
    expect(p).not.toContain("Replace the");
  });

  it("인물이 있으면 소품 자리에 그 인물을 그리고, 글자를 가리지 않게, 다른 사람은 넣지 않게", () => {
    const p = finishPrompt(["오픈 기념", "30%"], "glossy", "fitness", "9:16", '덤벨 운동을 하는 "20대" 남성\n', "3d");
    expect(p).toContain("Replace the fitness prop with this as the hero");
    expect(p).toContain("덤벨 운동을 하는 '20대' 남성".replace(/'/g, " ").replace(/\s+/g, " ").trim());
    expect(p).toContain("must not cover or touch any letter");
    expect(p).toContain("no other people or main objects");
    expect(p).toContain("3D animated film");
    expect(p).not.toContain("the fitness prop, the round badge");
    expect(finishPrompt(["오픈"], "glossy", "fitness", "9:16", "20대 남성", "real")).toContain("photorealistically");
  });

  it("인물 글은 따옴표·줄바꿈을 빼고 120자까지", () => {
    expect(cleanPerson('a "b"\nc')).toBe("a b c");
    expect(cleanPerson("가".repeat(200))).toHaveLength(120);
  });
});
