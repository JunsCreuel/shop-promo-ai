import { describe, expect, it } from "vitest";
import { BLOG_SPOTS_MAX, cleanSpots, splitParagraphs } from "./paragraphs";

describe("블로그 글 문단 나누기", () => {
  it("빈 줄로 나누고, 문단 안 줄바꿈은 그대로 둔다", () => {
    expect(splitParagraphs("첫 문단 첫 줄\n첫 문단 둘째 줄\n\n둘째 문단\n\n\n셋째 문단")).toEqual(["첫 문단 첫 줄\n첫 문단 둘째 줄", "둘째 문단", "셋째 문단"]);
  });

  it("빈 줄이 없는 글은 줄마다 문단", () => {
    expect(splitParagraphs("하나\n둘\r\n셋")).toEqual(["하나", "둘", "셋"]);
  });

  it("빈칸만 있는 줄도 빈 줄로 보고, 빈 글은 빈 목록", () => {
    expect(splitParagraphs("  가  \n   \n  나 ")).toEqual(["가", "나"]);
    expect(splitParagraphs("  \n ")).toEqual([]);
  });
});

describe("사진 자리 다듬기", () => {
  const s = (after: number, scene = "a bowl of soup") => ({ after, scene, alt: "국" });
  it("문단 범위 밖 · 같은 문단 두 번 · 빈 장면은 빼고 문단 순서대로", () => {
    expect(cleanSpots([s(4), s(1), s(1), s(9), s(2, " "), s(-1), s(0)], 5).map((x) => x.after)).toEqual([0, 1, 4]);
  });
  it("최대 장수까지만", () => {
    expect(cleanSpots(Array.from({ length: 10 }, (_, i) => s(i)), 10)).toHaveLength(BLOG_SPOTS_MAX);
  });
});
