import { describe, expect, it } from "vitest";
import { DRAFT_PALETTES, draftMissing, draftTexts } from "./fullDraft";
import { FULL_PRESETS } from "./fullPresets";

/** 업종 예시 8개: 시험 화면 칸 글자 수 안에 들어가고, 꼭 있어야 할 칸이 다 있고, 색 묶음이 있다 */
describe("전체 렌더 업종 예시", () => {
  it("8개, id 가 겹치지 않는다", () => {
    expect(FULL_PRESETS).toHaveLength(8);
    expect(new Set(FULL_PRESETS.map((p) => p.id)).size).toBe(8);
  });

  it.each(FULL_PRESETS.map((p) => [p.name, p] as const))(
    "%s: 칸 글자 수 안, 빠진 칸 없음",
    (_, p) => {
      const d = p.draft;
      expect(draftMissing(d)).toEqual([]);
      // FullLab 입력 칸 maxLength 와 같게
      expect(d.shop.length).toBeLessThanOrEqual(20);
      expect(d.label.length).toBeLessThanOrEqual(16);
      expect(d.headline.length).toBeLessThanOrEqual(30);
      expect(d.points.length).toBeLessThanOrEqual(40);
      expect(d.price.length).toBeLessThanOrEqual(14);
      expect(d.was.length).toBeLessThanOrEqual(14);
      expect(p.subject.length).toBeLessThanOrEqual(200);
      expect(DRAFT_PALETTES[p.palette]).toBeDefined();
      // 제목 두 줄 · 특징 두 줄까지만 쓴다 (넘치면 밑그림에서 잘림)
      expect(d.headline.split("\n").length).toBeLessThanOrEqual(2);
      expect(d.points.split("\n").length).toBeLessThanOrEqual(2);
      expect(draftTexts(d).length).toBeGreaterThanOrEqual(5);
      // G 배경 큰 글자: 영어 대문자 한 단어, 시험 화면 칸 14자 안
      expect(p.bigWord).toMatch(/^[A-Z]{2,14}$/);
    },
  );
});
