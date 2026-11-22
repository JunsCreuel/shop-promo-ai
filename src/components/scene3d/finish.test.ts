import { describe, expect, it } from "vitest";
import { BANNER_SIZES } from "../banner-editor/templates";
import { bandHeight, sceneZones } from "./spec";
import { finishRegion, styleForFont } from "./finish";

/** 3D 마무리 렌더: 이미지 AI 에 보내는 부분이 입체 제목·주인공을 다 담는지 */
describe("마무리 렌더로 보내는 부분", () => {
  // 인스타 피드 4:5 는 새 엔진(전체 렌더)으로만 만든다 — 예전 3D 마무리로 보내지 않음 (2026-11-22)
  for (const size of BANNER_SIZES.filter((s) => s.id !== "sns45")) {
    it(`${size.id}`, () => {
      const r = finishRegion(size);
      if (size.width / size.height > 1.6) return expect(r).toBeNull(); // 가로 현수막은 아직 밑그림 그대로
      expect(r).not.toBeNull();
      const z = sceneZones(size, bandHeight(size));
      // 제목과 주인공(숫자·소품)은 보내는 부분 안에, 사라지는 구간(아래 8%)보다 위에 있어야 한다
      const safe = r!.fade ? r!.h * 0.92 : r!.h;
      expect(z.title.y + z.title.h).toBeLessThanOrEqual(safe);
      expect(z.hero.y + z.hero.h).toBeLessThanOrEqual(safe);
      expect(r!.h).toBeLessThanOrEqual(size.height);
      const ratio = { "9:16": 9 / 16, "3:4": 3 / 4, "1:1": 1 }[r!.aspect];
      expect(Math.abs(size.width / r!.h - ratio)).toBeLessThan(0.01);
    });
  }

  it("말랑한 글꼴은 풍선, 굵고 각진 글꼴은 매끈한 플라스틱", () => {
    expect(styleForFont("bagel")).toBe("balloon");
    expect(styleForFont("bubble")).toBe("balloon");
    expect(styleForFont("heavy")).toBe("glossy");
    expect(styleForFont("display")).toBe("glossy");
  });
});
