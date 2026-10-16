import { describe, expect, it } from "vitest";
import { bannerSlotsFor } from "@/lib/banner/spec";
import { toShopData } from "@/lib/ai/shopData";
import { exampleShop } from "@/lib/ai/testing/fixtures";
import type { P3Params } from "@/lib/ai/types";
import { makeCheckContext } from "../copy";
import { bannerDeficit, bannerLockedCopy, bannerRegenParams, checkConditionsShort, evaluateBannerRound, mergeBannerOutcomes, shareKeyword } from "./banner";

const ctx = makeCheckContext(toShopData(exampleShop()));
const sizes = ["square", "portrait", "story"] as const;
const params: P3Params = {
  bannerType: "event",
  today: "2026-10-16",
  season: "가을",
  sizes: sizes.map((size) => ({ size, slots: bannerSlotsFor("event", size).filter((s) => s.slotId === "title") })),
};

function output(titles: Record<(typeof sizes)[number], string[]>) {
  return {
    sizes: sizes.map((size) => ({ size, slots: [{ slotId: "title", candidates: titles[size] }] })),
    recommendedPhotoId: "nope",
    notApplied: "",
  };
}

describe("P3 배너 검사", () => {
  it("크기별 maxChars 로 따로 세고, 한 크기에서 탈락한 순번은 세 크기 모두에서 버린다", () => {
    const round = evaluateBannerRound(
      output({
        square: ["첫 방문 이벤트", "첫 방문 손님을 위한 이벤트", "가을 관리 이벤트"], // 2번째는 12자 초과
        portrait: ["첫 방문 이벤트", "첫 방문 손님 이벤트", "가을 관리 이벤트"],
        story: ["첫 방문 이벤트", "첫 방문 손님 이벤트", "가을 관리 이벤트"],
      }),
      params,
      ctx,
    );
    const title = round.outcomes.get("title")!;
    expect(title.passed.square).toEqual(["첫 방문 이벤트", "가을 관리 이벤트"]);
    expect(title.passed.story).toEqual(["첫 방문 이벤트", "가을 관리 이벤트"]);
    expect(bannerDeficit(title)).toBe(1);
    // 없는 사진 id 는 비운다
    expect(round.recommendedPhotoId).toBe("");
    const regen = bannerRegenParams(params, round.outcomes)!;
    expect(regen.sizes.map((s) => s.slots.map((x) => [x.slotId, x.count]))).toEqual([[["title", 1]], [["title", 1]], [["title", 1]]]);
  });

  it("숫자·혜택 크기 단어(무료·반값)·(확인 필요)는 배너에서 제거", () => {
    const round = evaluateBannerRound(
      output({ square: ["20% 할인", "무료 관리", "(확인 필요)"], portrait: ["a", "b", "c"], story: ["a", "b", "c"] }),
      params,
      ctx,
    );
    expect(round.outcomes.get("title")!.passed.square).toEqual([]);
  });

  it("재생성 결과는 순번을 맞춰 더한다", () => {
    const base = evaluateBannerRound(
      output({ square: ["첫 방문 이벤트", "가을 관리 이벤트", "관리 이벤트 소식"], portrait: ["첫 방문 이벤트", "가을 관리 이벤트", "x".repeat(20)], story: ["첫 방문 이벤트", "가을 관리 이벤트", "관리 이벤트 소식"] }),
      params,
      ctx,
    ).outcomes;
    const regen = bannerRegenParams(params, base)!;
    const next = evaluateBannerRound(output({ square: ["이벤트 안내"], portrait: ["이벤트 안내"], story: ["이벤트 안내"] }), regen, ctx).outcomes;
    const merged = mergeBannerOutcomes(base, next).get("title")!;
    expect(merged.passed.portrait).toEqual(["첫 방문 이벤트", "가을 관리 이벤트", "이벤트 안내"]);
    expect(bannerDeficit(merged)).toBe(0);
    expect(bannerLockedCopy(new Map([["subtitle", { ...merged, slotId: "subtitle" }]]), new Set(["title"]))).toHaveLength(3);
  });

  it("크기 사이 핵심 단어 공유 (경고용)", () => {
    expect(shareKeyword("첫 방문 이벤트", "첫 방문 손님 이벤트")).toBe(true);
    expect(shareKeyword("가을 관리", "편히 쉬어요")).toBe(false);
  });
});

describe("P3-1 조건 줄 검사 (checkConditionsShort)", () => {
  const conditions = "첫 방문 고객님 1인 1회 한정, 다른 이벤트와는 중복으로 적용되지 않습니다. 예약 필수";
  const v = (text: string, keptAllConditions = true) => ({ size: "square" as const, text, keptAllConditions });

  it("숫자는 개수까지 원문과 같아야 한다 (순서 무관)", () => {
    expect(checkConditionsShort(conditions, v("첫 방문 1인 1회 한정·타 이벤트 중복 불가·예약 필수"), 40, ctx)).toMatchObject({ ok: true });
    expect(checkConditionsShort(conditions, v("첫 방문 1회 1인 한정·타 이벤트 중복 불가·예약 필수"), 40, ctx).ok).toBe(true);
    expect(checkConditionsShort(conditions, v("첫 방문 1인 2회 한정·타 이벤트 중복 불가·예약 필수"), 40, ctx).reason).toContain("숫자");
    expect(checkConditionsShort(conditions, v("첫 방문 1인 한정·타 이벤트 중복 불가·예약 필수"), 40, ctx).ok).toBe(false);
  });

  it("원문의 제한어가 빠지면 버린다", () => {
    expect(checkConditionsShort(conditions, v("첫 방문 1인 1회 한정·예약 필수"), 28, ctx).reason).toContain("중복");
  });

  it("keptAllConditions true 면 글자 수를 다시 세고, false 면 글자 수로 지우지 않는다", () => {
    const long = "첫 방문 1인 1회 한정·다른 이벤트와 중복 불가·예약 필수예요"; // 34자
    expect(checkConditionsShort(conditions, v(long, true), 28, ctx).ok).toBe(false);
    expect(checkConditionsShort(conditions, v(long, false), 28, ctx).ok).toBe(true);
  });

  it("연락처·의료 표현은 그대로 검사한다", () => {
    expect(checkConditionsShort(conditions, v("첫 방문 1인 1회 한정·중복 불가·예약 필수 www.a.com"), 60, ctx).reason).toContain("링크");
  });
});
