import { describe, expect, it } from "vitest";
import { tasteGuide, type TasteRow } from "./ratingKinds";

/** 운영자 평가 → 분석 AI 취향 안내 */

const plan = (o: Partial<NonNullable<TasteRow["plan"]>> = {}) => ({
  direction: "info_rich",
  bg: "#fff5ec",
  bg2: "#ffd3bf",
  ink: "#3a1c14",
  accent: "#ff6547",
  titleStyle: "accent_line2",
  blocks: ["label", "prices"],
  hero: "jar",
  compose: "badge",
  ...o,
});
const row = (
  good: boolean,
  o: Partial<TasteRow> = {},
  p: Partial<NonNullable<TasteRow["plan"]>> = {},
  t = "2026-11-11T00:00:00Z",
): TasteRow => ({
  good,
  reasons: [],
  memo: "",
  plan: plan(p),
  sizeId: "xbanner",
  purpose: "event",
  updatedAt: t,
  ...o,
});

describe("평가 반영 (취향 안내)", () => {
  it("평가가 3개보다 적으면 넣지 않는다", () => {
    expect(tasteGuide([row(true), row(true)])).toBe("");
  });

  it("좋았던 설계는 같은 크기를 먼저, 방향이 겹치지 않게 최대 3개", () => {
    const g = tasteGuide(
      [
        row(
          true,
          { sizeId: "sns" },
          { direction: "big_type", bg: "#000001" },
          "2026-11-11T09:00:00Z",
        ),
        row(true, {}, { direction: "info_rich", bg: "#000002" }, "2026-11-11T01:00:00Z"),
        row(true, {}, { direction: "info_rich", bg: "#000003" }, "2026-11-11T02:00:00Z"),
        row(true, {}, { direction: "quiet_luxe", bg: "#000004" }),
        row(true, {}, { direction: "photo_hero", bg: "#000005" }),
      ],
      { sizeId: "xbanner", purpose: "event" },
    );
    const likes = g
      .split("좋았던 설계:\n")[1]
      .split("\n")
      .filter((l) => l.startsWith("- "));
    expect(likes).toHaveLength(3);
    // 같은 크기(X배너)가 먼저, 같은 방향 중에는 최근 것
    expect(likes[0]).toContain("#000003");
    expect(g).not.toContain("#000002");
    expect(g).not.toContain("#000001");
    expect(g).toContain("그대로 베끼지 않습니다");
  });

  it("안 어울린다는 소품, 별로가 많은 구도, 촌스러운 색, 복잡함 쏠림, 메모를 피할 것으로", () => {
    const g = tasteGuide([
      row(
        false,
        { reasons: ["prop", "busy"], memo: "크림 통이 너무 커요" },
        { hero: "gift", compose: "float", bg: "#123456", accent: "#abcdef" },
      ),
      row(
        false,
        { reasons: ["prop", "busy", "color"] },
        { hero: "gift", compose: "float", bg: "#222222", accent: "#ff0000" },
      ),
      row(false, { reasons: ["overlap"] }, { compose: "float" }),
      row(true, {}, { hero: "jar", compose: "badge" }),
    ]);
    expect(g).toContain("소품 gift");
    expect(g).not.toContain("소품 jar (");
    expect(g).toContain("구도 float");
    expect(g).toContain("바탕 #222222 + 강조 #ff0000");
    expect(g).toContain("복잡하다는 평가 2번");
    expect(g).toContain("크림 통이 너무 커요");
  });

  it("좋음이 더 많은 소품은 피하지 않는다", () => {
    const g = tasteGuide([
      row(false, { reasons: ["prop"] }, { hero: "cup" }),
      row(false, { reasons: ["prop"] }, { hero: "cup" }),
      row(true, {}, { hero: "cup" }),
      row(true, {}, { hero: "cup" }),
      row(true, {}, { hero: "cup" }),
    ]);
    expect(g).not.toContain("소품 cup (");
  });
});
