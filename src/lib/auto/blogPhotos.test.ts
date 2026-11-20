import { describe, expect, it } from "vitest";
import { BLOG_PHOTOS_SYSTEM, readPlan } from "./blogPhotos";

/**
 * 블로그 사진 글 종류 (2026-11-20 대표 "정보성 글인지 음식 글인지 세분화, 정보성 글일 때 생성" ·
 * "음식도 있을 수 있지만 생성하면서 변형시키는 경우가 많아서 조심"):
 * 가게·음식 소개 글은 사진을 만들지 않고, 정보성 글에 나오는 음식은 진짜 모습을 정확히 적게 한다.
 */
const spot = (after: number) => ({ after, scene: "a wooden table by a window", alt: "창가 나무 탁자" });

describe("글 종류 읽기", () => {
  it("정보성 글이면 사진 자리를 다듬어 돌려준다", () => {
    const plan = readPlan({ kind: "info", spots: [spot(3), spot(0), spot(9)] }, 5);
    expect(plan.kind).toBe("info");
    expect(plan.spots.map((s) => s.after)).toEqual([0, 3]);
  });

  it("가게·음식 소개 글이면 자리를 골라 와도 사진을 만들지 않는다", () => {
    expect(readPlan({ kind: "store", spots: [spot(0), spot(1)] }, 5)).toEqual({ kind: "store", spots: [] });
  });

  it("모양이 틀린 답은 읽지 못함", () => {
    expect(() => readPlan({ kind: "other", spots: [spot(0)] }, 5)).toThrow();
    expect(() => readPlan({ spots: [spot(0)] }, 5)).toThrow();
    expect(() => readPlan("not json", 5)).toThrow();
  });

  it("정보성 글인데 쓸 자리가 하나도 없으면 실패", () => {
    expect(() => readPlan({ kind: "info", spots: [spot(9)] }, 5)).toThrow();
  });
});

describe("지시문", () => {
  it("글 종류를 먼저 정하고, 가게·음식 소개 글은 자리를 비우게 한다", () => {
    expect(BLOG_PHOTOS_SYSTEM).toMatch(/"store"/);
    expect(BLOG_PHOTOS_SYSTEM).toMatch(/"info"/);
  });

  it("정보성 글의 음식은 진짜 모습(국물 색·재료·그릇)을 적고, 자신 없으면 재료·과정 장면으로", () => {
    expect(BLOG_PHOTOS_SYSTEM).toMatch(/국물 색/);
    expect(BLOG_PHOTOS_SYSTEM).toMatch(/그릇/);
    expect(BLOG_PHOTOS_SYSTEM).toMatch(/재료·손질 과정/);
  });
});
