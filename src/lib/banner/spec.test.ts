import { describe, expect, it } from "vitest";
import { BANNER_SIZE_SPECS, CONDITION_LINE_MAX_CHARS, bannerImagePath, bannerSlotsFor } from "./spec";

describe("배너 크기", () => {
  it("mvp-spec 의 세 크기", () => {
    expect(BANNER_SIZE_SPECS.square).toMatchObject({ width: 1080, height: 1080 });
    expect(BANNER_SIZE_SPECS.portrait).toMatchObject({ width: 1080, height: 1350 });
    expect(BANNER_SIZE_SPECS.story).toMatchObject({ width: 1080, height: 1920 });
  });
});

describe("배너 글 칸 (engine-prompts.md 표 그대로)", () => {
  it("이벤트 배너: title·subtitle·ctaLine, 혜택 단어 허용", () => {
    const square = bannerSlotsFor("event", "square");
    expect(square.map((s) => s.slotId)).toEqual(["title", "subtitle", "ctaLine"]);
    expect(square.find((s) => s.slotId === "title")).toMatchObject({ maxChars: 12, count: 3, offerAllowed: true });
    expect(bannerSlotsFor("event", "story").find((s) => s.slotId === "subtitle")).toMatchObject({ maxChars: 36, count: 2 });
    expect(bannerSlotsFor("event", "portrait").find((s) => s.slotId === "ctaLine")).toMatchObject({ maxChars: 16 });
  });

  it("공지 배너: ctaLine 은 필요할 때만, 혜택 단어 금지", () => {
    expect(bannerSlotsFor("notice", "square").map((s) => s.slotId)).toEqual(["title", "subtitle"]);
    const withCta = bannerSlotsFor("notice", "story", { includeOptional: true });
    expect(withCta.map((s) => s.slotId)).toEqual(["title", "subtitle", "ctaLine"]);
    expect(withCta.every((s) => s.offerAllowed === false)).toBe(true);
  });

  it("메뉴판: header·tagline", () => {
    const portrait = bannerSlotsFor("menuBoard", "portrait");
    expect(portrait).toEqual([
      expect.objectContaining({ slotId: "header", maxChars: 12, count: 3, offerAllowed: false }),
      expect.objectContaining({ slotId: "tagline", maxChars: 28, count: 2, offerAllowed: false }),
    ]);
  });

  it("조건 줄 글자 수", () => {
    expect(CONDITION_LINE_MAX_CHARS).toEqual({ square: 28, portrait: 32, story: 40 });
  });

  it("배너 이미지 주소", () => {
    expect(bannerImagePath("s1", "event", "square", "e1")).toBe("/api/banner/s1/event/square?target=e1");
  });
});
