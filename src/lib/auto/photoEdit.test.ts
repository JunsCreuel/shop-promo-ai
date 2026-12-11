import { describe, expect, it, vi } from "vitest";

vi.mock("./imageGen", () => ({
  falClient: () => ({}),
  removeBackground: async () => null,
  upscaleImage: async () => ({ buf: Buffer.from(""), type: "image/jpeg" }),
}));

import { PHOTO_TOOLS, studioPrompt } from "./photoEdit";

/** 사진 편집기 (2026-11-20 P-030) */
describe("사진 편집기", () => {
  it("도구 셋과 크레딧 이름", () => {
    expect(PHOTO_TOOLS).toEqual({ cut: "photoCut", sharp: "photoSharp", studio: "photoStudio" });
  });
  it("스튜디오 사진: 같은 상품 그대로, 꾸미거나 바꾸지 않고, 글자·사람 없이", () => {
    const p = studioPrompt();
    expect(p).toContain("SAME item");
    expect(p).toMatch(/do not beautify, replace or add/i);
    expect(p).toContain("No text");
  });
});
