import { describe, expect, it } from "vitest";
import {
  BASE_LANDING_SLOTS,
  buildLandingSlots,
  getLandingTemplate,
  isEventRunning,
  toCopySlotConfig,
} from "./slots";

const byId = (id: string) => BASE_LANDING_SLOTS.find((s) => s.slotId === id);

describe("랜딩 글 칸 (engine-prompts.md 표 그대로)", () => {
  it("글자 수와 후보 수", () => {
    expect(byId("hero.headline")).toMatchObject({ maxChars: 18, count: 3 });
    expect(byId("hero.subcopy")).toMatchObject({ maxChars: 45, count: 2 });
    expect(byId("hero.ctaLabel")).toMatchObject({ maxChars: 10, count: 3 });
    expect(byId("benefit2.title")).toMatchObject({ maxChars: 12, count: 1, group: "benefit2" });
    expect(byId("benefit2.desc")).toMatchObject({ maxChars: 45, count: 1, group: "benefit2" });
    expect(byId("recommend3")).toMatchObject({ maxChars: 20, count: 1, group: "" });
    expect(byId("faq5.question")).toMatchObject({ maxChars: 30, group: "faq5" });
    expect(byId("faq5.answer")).toMatchObject({ maxChars: 90, group: "faq5" });
    expect(byId("location.guide")).toMatchObject({ maxChars: 40, count: 1 });
    expect(byId("closing.line")).toMatchObject({ maxChars: 30, count: 2 });
  });

  it("고정 칸 수: 첫 화면 3 + 장점 6 + 추천 3 + FAQ 10 + 오시는 길 1 + 마무리 1", () => {
    expect(BASE_LANDING_SLOTS).toHaveLength(24);
    expect(BASE_LANDING_SLOTS.every((s) => s.offerAllowed === false)).toBe(true);
  });

  it("메뉴·진행 중 이벤트마다 칸이 늘어난다", () => {
    const slots = buildLandingSlots(
      getLandingTemplate("basic"),
      {
        menus: [
          { id: "m2", name: "각질 관리", order: 2 },
          { id: "m1", name: "수분 관리", order: 1 },
        ],
        events: [
          {
            id: "e1",
            title: "가을 이벤트",
            active: true,
            startDate: "2026-10-01",
            endDate: "2026-10-31",
          },
          {
            id: "e2",
            title: "끝난 이벤트",
            active: true,
            startDate: "2026-01-01",
            endDate: "2026-01-31",
          },
        ],
      },
      "2026-10-16",
    );
    const ids = slots.map((s) => s.slotId);
    expect(ids).toContain("menu.m1.intro");
    expect(ids.indexOf("menu.m1.intro")).toBeLessThan(ids.indexOf("menu.m2.intro"));
    expect(ids).toContain("event.e1.intro");
    expect(ids).not.toContain("event.e2.intro");
    const eventSlot = slots.find((s) => s.slotId === "event.e1.intro");
    expect(eventSlot).toMatchObject({ maxChars: 40, count: 2, offerAllowed: true });
    expect(slots.find((s) => s.slotId === "menu.m1.intro")).toMatchObject({
      maxChars: 80,
      count: 1,
    });
  });

  it("AI 요청용 칸 설정에는 block 이 없다", () => {
    expect(toCopySlotConfig(BASE_LANDING_SLOTS[0])).not.toHaveProperty("block");
  });

  it("이벤트 진행 여부", () => {
    expect(isEventRunning({ active: false, startDate: null, endDate: null }, "2026-10-16")).toBe(
      false,
    );
    expect(isEventRunning({ active: true, startDate: null, endDate: null }, "2026-10-16")).toBe(
      true,
    );
    expect(
      isEventRunning({ active: true, startDate: "2026-10-17", endDate: null }, "2026-10-16"),
    ).toBe(false);
  });
});
