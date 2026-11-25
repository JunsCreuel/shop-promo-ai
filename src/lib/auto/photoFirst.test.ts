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
  // 2026-11-25 실제 자영업자 "튀김·라멘 국물이 너무 AI 같다" — 포스터 업종 규칙과 같은 실사 줄
  it("음식 사진: 김·얕은 초점을 시키지 않고 실제 식당 사진처럼, 튀김·국물은 실사 줄", () => {
    for (const v of [0, 1] as const) {
      const p = photoPrompt("food", "thick crispy pork loin cutlet", v);
      expect(p).not.toMatch(/gentle steam|shallow depth of field/);
      expect(p).toMatch(/real photo taken in this restaurant/);
      expect(p).toMatch(/Fried food/);
    }
    expect(photoPrompt("food", "rich tonkotsu ramen with chashu", 0)).toMatch(/Soup and noodles/);
    expect(photoPrompt("cafe", "yuzu ade", 0)).not.toMatch(/real photo taken in this restaurant/);
    // 분석이 쓴 "김이 나는" 말은 뺀다 (라멘 시험에서 김이 남음)
    const ramen = photoPrompt("food", "steaming bowl of rich tonkotsu ramen with pork slices and egg", 0);
    expect(ramen).toContain("bowl of rich tonkotsu ramen with pork slices and egg");
    expect(ramen).not.toMatch(/steaming/i);
  });
  it("두 장은 다른 장면", () => {
    expect(photoPrompt("cafe", "yuzu ade", 0)).not.toBe(photoPrompt("cafe", "yuzu ade", 1));
    expect(photoPrompt("food", "", 1)).toContain("signature dish");
  });
});
