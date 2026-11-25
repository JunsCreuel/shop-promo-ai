import { describe, expect, it, vi } from "vitest";

vi.mock("./fullRender", () => ({ FULL_TEXT_MODEL: "test", sceneRender: vi.fn() }));
vi.mock("./costMeter", () => ({ meterFal: vi.fn() }));

import { photoPrompt } from "./photoFirst";

/** 사진 먼저 (2026-11-25): 시험에서 밥·반찬이 붙으면 판매 조건으로 오해 → 설명한 것만, 글자 없이, 두 장은 각도·배경이 다르게 */
describe("사진 먼저 지시문", () => {
  it("글자·주문하지 않은 음식 금지, 주인공은 그대로", () => {
    const p = photoPrompt("food", "a pot of Korean spicy braised chicken with potatoes", 0);
    expect(p).toContain("a pot of Korean spicy braised chicken with potatoes");
    expect(p).toContain("Absolutely no text");
    expect(p).toContain("No rice bowls, side dishes");
  });
  it("두 장은 다른 장면", () => {
    expect(photoPrompt("cafe", "yuzu ade", 0)).not.toBe(photoPrompt("cafe", "yuzu ade", 1));
    expect(photoPrompt("food", "", 1)).toContain("signature dish");
  });
});
