import { describe, expect, it } from "vitest";
import { DEFAULT_BRAND, bannerPalette, contrastRatio, mix, readableOn } from "./colors";

describe("배너 색", () => {
  it("브랜드 색이 없거나 모양이 틀리면 기본색", () => {
    expect(bannerPalette(null).primary).toBe(DEFAULT_BRAND.primary);
    expect(bannerPalette({ primary: "red; background:url(x)", accent: "#zzzzzz" }).primary).toBe(DEFAULT_BRAND.primary);
    expect(bannerPalette({ primary: "#112233", accent: "#445566" }).primary).toBe("#112233");
  });
  it("색 섞기", () => {
    expect(mix("#000000", "#FFFFFF", 0.5)).toBe("#808080");
  });
  it("밝은 바탕에는 진한 글씨, 진한 바탕에는 흰 글씨", () => {
    expect(readableOn("#F4C6D0")).toBe("#1F2522");
    expect(readableOn("#3A6757")).toBe("#FFFFFF");
  });
  it("어떤 브랜드 색이든 제목 글씨는 바탕에서 잘 보인다 (대비 7 이상)", () => {
    for (const primary of ["#F4C6D0", "#FFFF00", "#3A6757", "#FFFFFF", "#000000"]) {
      const p = bannerPalette({ primary, accent: "#FFE8A3" });
      expect(contrastRatio(p.heading, p.background)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(p.onPrimary, p.primary)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
