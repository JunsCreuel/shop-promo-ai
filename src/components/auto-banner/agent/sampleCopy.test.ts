import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRAISE_SAMPLES, sampleImage } from "./sampleCopy";
import { CHAT_GOODS, goodThumb } from "./goods";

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
    expect(goodThumb(good("a4"), "food")).toBe("");
    expect(goodThumb(good("web"), "cafe")).toBe("");
    expect(goodThumb(good("web"), "fitness")).toBe("/create/goods/web-fitness.webp");
    expect(goodThumb(good("sns"), "food")).toBe("");
    expect(goodThumb(good("sns"), "fitness")).toBe("");
    expect(goodThumb(good("sns"), "cafe")).toBe("/create/goods/sns-cafe.webp");
  });
});
