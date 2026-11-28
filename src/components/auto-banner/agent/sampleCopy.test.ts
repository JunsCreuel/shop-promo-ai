import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRAISE_SAMPLES, sampleImage } from "./sampleCopy";
import { CHAT_GOODS, STARTER_GOODS, goodPreviews, goodThumb } from "./goods";
import { briefLooks, lookChoices } from "../fullEngine";
import { situationById } from "../situations";

const good = (id: string) => CHAT_GOODS.find((g) => g.id === id)!;

/** 2026-11-28 대표 결정 ①: 칭찬 줄 있는 견본은 기법을 남기고 그림 자리만 짜임 그림, 상품 칸은 같은 업종의 깨끗한 그림 → 없으면 비율 칸 */
describe("칭찬 줄 있는 견본 (sampleCopy)", () => {
  it("표의 그림은 모두 실제 파일 (경로를 잘못 적으면 거르지 못함)", () => {
    for (const src of Object.keys(PRAISE_SAMPLES)) expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
  });

  it("디자인 목록: 칭찬 줄 있는 그림은 짜임 그림(null), 깨끗한 그림은 그대로", () => {
    expect(sampleImage("darktable", "food")).toBeNull();
    expect(sampleImage("studio", "cafe")).toBeNull();
    expect(sampleImage("bleed", "fitness")).toBeNull();
    expect(sampleImage("sticker", "food")).toBe("/create/looks/food/sticker.webp");
    expect(sampleImage("riso", "cafe")).toBe("/create/looks/cafe/riso.webp");
    expect(sampleImage("infopanel", "fitness")).toBe("/create/looks/fitness/infopanel.webp");
  });

  it("상품 칸: 같은 업종의 깨끗한 그림으로, 없으면 비율 칸(빈 글)", () => {
    expect(goodThumb(good("a2"), "food")).toBe("/create/looks/food/sticker.webp");
    expect(goodThumb(good("a2"), "cafe")).toBe("/create/looks/cafe/riso.webp");
    expect(goodThumb(good("a2"), "fitness")).toBe("/create/looks/fitness/promolist.webp");
    expect(goodThumb(good("a2"), "")).toBe("/create/looks/food/sticker.webp");
    expect(goodThumb(good("a4"), "food")).toBe("/create/situations/food-new.webp");
    expect(goodThumb(good("web"), "cafe")).toBe("");
    expect(goodThumb(good("web"), "fitness")).toBe("/create/goods/web-fitness.webp");
    expect(goodThumb(good("sns"), "food")).toBe("");
    expect(goodThumb(good("sns"), "fitness")).toBe("");
    expect(goodThumb(good("sns"), "cafe")).toBe("/create/goods/sns-cafe.webp");
  });
});

/** 2026-11-28 대표 "웹배너는 웹배너 사이즈에 맞게 나온 디자인이 추천으로" · "블로그 포스팅은 추후" · "인스타 카드배너 항목 추가" */
describe("웹 광고배너 16:9 · 준비 중 상품", () => {
  it("웹배너는 세로 짜임(세로 붓글씨 · 큰 한 글자)을 고르는 목록과 추천 칸에서 뺀다, 포스터는 그대로", () => {
    expect(lookChoices("food", undefined, "web")).not.toEqual(expect.arrayContaining(["brushv"]));
    expect(lookChoices("food", undefined, "web")).not.toContain("glyph");
    expect(lookChoices("food", undefined, "a2")).toEqual(expect.arrayContaining(["brushv", "glyph"]));
    const sit = situationById("food-new");
    expect(briefLooks([], 2, "food", sit, "web")).not.toContain("brushv");
    expect(briefLooks([], 2, "food", sit, "a2")).toEqual(briefLooks([], 2, "food", sit));
    expect(briefLooks(["brushv"], 2, "food", sit, "web")).not.toContain("brushv");
  });

  it("웹배너 견본은 16:9 그림만 (없으면 짜임 그림), 포스터 견본을 쓰지 않는다", () => {
    expect(sampleImage("promohero", "fitness", "web")).toBe("/create/goods/web-fitness.webp");
    expect(sampleImage("infopanel", "fitness", "web")).toBeNull();
    expect(sampleImage("sticker", "food", "web")).toBeNull();
    expect(sampleImage("sticker", "food", "a2")).toBe("/create/looks/food/sticker.webp");
  });

  it("블로그 사진 · 인스타 카드배너는 준비 중", () => {
    expect(good("blogphoto").soon).toBe(true);
    // 카드뉴스와 하나로 (대표): 이름만 인스타 카드배너, id cards 그대로
    expect(good("cards")).toMatchObject({ name: "인스타 카드배너", soon: true });
    expect(CHAT_GOODS.filter((g) => g.name.includes("카드"))).toHaveLength(1);
  });
});

/** P-020 A: 첫 화면 상품 아이콘 미리보기 = 지금 있는 우리 결과물 중 칭찬 줄 없는 것만 (그림 0장) */
describe("상품 아이콘 미리보기 (goodPreviews)", () => {
  it("미리보기 그림은 모두 실제 파일이고 칭찬 줄 표에 없다, 열린 상품은 한 장 이상", () => {
    for (const id of STARTER_GOODS) {
      const imgs = goodPreviews(id, "");
      if (!good(id).soon) expect(imgs.length, id).toBeGreaterThan(0);
      for (const src of imgs) {
        expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
        expect(Object.keys(PRAISE_SAMPLES)).not.toContain(src);
      }
    }
  });
  it("고른 업종 그림이 앞, 업종을 모르면 업종이 섞이게, 최대 3장", () => {
    expect(goodPreviews("a2", "fitness")[0]).toContain("/fitness/");
    expect(goodPreviews("a2", "cafe")[0]).toBe("/create/looks/cafe/riso.webp");
    expect(goodPreviews("a2", "").map((s) => s.split("/")[3])).toEqual(["food", "cafe", "fitness"]);
    expect(goodPreviews("a2", "").length).toBeLessThanOrEqual(3);
    expect(goodPreviews("sns45", "cafe")[0]).toBe("/create/goods/sns-cafe.webp");
  });
});
