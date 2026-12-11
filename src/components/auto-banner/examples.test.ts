import { describe, expect, it } from "vitest";
import { CONTENT_MAX, INDUSTRIES, MODEL_MAX } from "./brief";
import { PURPOSES } from "./options";
import { exampleFor } from "./examples";

/** 입력 칸 예시글: 업종 × 알릴 것마다 빠짐없이 있고, 서로 다르고, 칸 길이 안에 들어간다 */
describe("입력 칸 예시글", () => {
  it("업종 10종 × 알릴 것 6종 모두 두 줄짜리 알릴 내용이 있다", () => {
    for (const ind of INDUSTRIES)
      for (const pur of PURPOSES) {
        const ex = exampleFor(ind.id, pur.id);
        expect(ex.content.split("\n")).toHaveLength(2);
        expect(ex.content.length).toBeLessThanOrEqual(CONTENT_MAX);
        expect(ex.name.length).toBeGreaterThan(0);
        expect(ex.name.length).toBeLessThanOrEqual(40);
        expect(ex.menuPrice).toMatch(/^\d+$/);
        expect(ex.benefit.length).toBeLessThanOrEqual(60);
        expect(ex.period.length).toBeLessThanOrEqual(40);
        expect(ex.model.length).toBeLessThanOrEqual(MODEL_MAX);
      }
  });

  it("알릴 것을 바꾸면 알릴 내용 예시가 바뀌고, 업종을 바꾸면 가게 이름·내용이 바뀐다", () => {
    const all = INDUSTRIES.flatMap((ind) =>
      PURPOSES.map((pur) => exampleFor(ind.id, pur.id).content),
    );
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(INDUSTRIES.map((ind) => exampleFor(ind.id, "event").name)).size).toBe(
      INDUSTRIES.length,
    );
  });

  it("업종을 아직 안 골랐으면 피부·에스테틱 예시를 보여 준다", () => {
    expect(exampleFor("", "open")).toEqual(exampleFor("skin", "open"));
  });

  it("병원 예시에는 할인·무료 같은 유인 문구를 넣지 않는다", () => {
    for (const pur of PURPOSES) {
      const ex = exampleFor("clinic", pur.id);
      expect(`${ex.content} ${ex.benefit}`).not.toMatch(/할인|무료|이벤트 가격|1\+1/);
    }
  });
});
