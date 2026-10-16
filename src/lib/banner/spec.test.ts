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

describe("모듈 D 가 더한 도우미", async () => {
  const spec = await import("./spec");

  it("주소 값 검사: 종류·크기가 아니면 false", () => {
    expect(spec.isBannerType("event")).toBe(true);
    expect(spec.isBannerType("poster")).toBe(false);
    expect(spec.isBannerType(undefined)).toBe(false);
    expect(spec.isBannerSize("story")).toBe(true);
    expect(spec.isBannerSize("huge")).toBe(false);
  });

  it("종류별로 저장할 수 있는 칸 (notice 는 ctaLine 포함)", () => {
    expect(spec.allowedSlotIds("event")).toEqual(["title", "subtitle", "ctaLine"]);
    expect(spec.allowedSlotIds("notice")).toEqual(["title", "subtitle", "ctaLine"]);
    expect(spec.allowedSlotIds("menuBoard")).toEqual(["header", "tagline"]);
    expect(spec.bannerSlotDef("title")?.label).toBe("제목");
    expect(spec.bannerSlotDef("nope")).toBeNull();
  });

  it("조건 줄이 긴지 (크기별 글자 수 초과)", () => {
    expect(spec.conditionsTooLong(28, "square")).toBe(false);
    expect(spec.conditionsTooLong(29, "square")).toBe(true);
    expect(spec.conditionsTooLong(40, "story")).toBe(false);
  });

  it("이미지 주소: menuBoard 는 target 을 붙이지 않고, 주소 글자는 인코딩", () => {
    expect(spec.bannerImageUrl("s 1", "menuBoard", "square", { targetId: "x", version: "v1", download: true })).toBe(
      "/api/banner/s%201/menuBoard/square?v=v1&download=1",
    );
    expect(spec.bannerImageUrl("s1", "event", "story", { targetId: "e1" })).toBe("/api/banner/s1/event/story?target=e1");
  });

  it("파일 이름: 파일에 못 쓰는 글자·공백을 빼고 크기를 붙인다", () => {
    expect(spec.bannerFileName("예시 피부/관리실:\n", "event", "square")).toBe("예시피부관리실_이벤트배너_1080x1080.png");
    expect(spec.bannerFileName("", "menuBoard", "story")).toBe("배너_메뉴가격표_1080x1920.png");
  });
});
