import { describe, expect, it } from "vitest";
import { TELL_ASK, TELL_IDS, flagged, tellsOf } from "./tells";

describe("조잡한 AI 디자인 신호 (자동 검사 1단계)", () => {
  it("정한 신호만 · 중복 없이", () => {
    expect(tellsOf(["glow", "glow", "지어낸 것", 3, "cramped"])).toEqual(["glow", "cramped"]);
    expect(tellsOf("glow")).toEqual([]);
    expect(tellsOf(undefined)).toEqual([]);
  });
  it("두 개부터 걸림 (모음집 기준)", () => {
    expect(flagged(["glow"])).toBe(false);
    expect(flagged(["glow", "filler"])).toBe(true);
  });
  it("묻는 줄에 여덟 신호가 다 들어감", () => {
    expect(TELL_IDS).toHaveLength(8);
    for (const id of TELL_IDS) expect(TELL_ASK).toContain(`${id}(`);
  });
});
