import { describe, expect, it } from "vitest";
import { finishPrompt, sameText } from "./finish";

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
