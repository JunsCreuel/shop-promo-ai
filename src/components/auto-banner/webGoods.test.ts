import { describe, expect, it } from "vitest";
import { WEB_LOOKS, WEB_REAL_LOOKS } from "@/components/admin/fullDraft";
import { GOODS_AVOID, GOODS_PREFER, WEB_GOODS, webGoodsKind } from "./webGoods";

/** P-030 (2026-12-01 대표 레퍼런스 세트 웹배너 203장): 상품 종류 다섯 — 뷰티 · 패션 · 카페 · 식품 · 생활 */
describe("웹배너 상품 종류", () => {
  it("사장님이 적은 상품 낱말로 가린다", () => {
    const cases: [string, string][] = [
      ["수분크림", "beauty"],
      ["비타민 앰플", "beauty"],
      ["린넨 셔츠", "fashion"],
      ["가죽 가방", "fashion"],
      ["떡볶이 밀키트", "food"],
      ["제주 한라봉", "food"],
      ["고추장", "food"],
      ["아이스 아메리카노", "cafe"],
      ["생크림 케이크", "cafe"],
      ["아이스크림", "cafe"],
      ["무선 이어폰", "living"],
      ["핸드 커피 그라인더", "living"],
      ["a hand coffee grinder", "living"],
      ["skincare serum bottles", "beauty"],
      ["a linen dress", "fashion"],
    ];
    for (const [t, want] of cases) expect(webGoodsKind(t), t).toBe(want);
  });
  it("상품 글 → 넣을 글 → 가게 업종 순, 못 가리면 없음", () => {
    expect(webGoodsKind("", ["봄 신상 입고", "린넨 셔츠"])).toBe("fashion");
    expect(webGoodsKind("수분크림", ["떡볶이"])).toBe("beauty");
    expect(webGoodsKind("", ["봄맞이 기획전", "전 상품 30% 할인"], "cafe")).toBe("cafe");
    expect(webGoodsKind("", ["봄맞이 기획전", "전 상품 30% 할인", "온유 스토어"])).toBeUndefined();
    expect(webGoodsKind("", [], "fitness")).toBeUndefined();
  });
  it("종류마다 먼저 쓸 틀 · 뺄 틀은 웹배너 틀 가운데, 서로 겹치지 않음", () => {
    const all: readonly string[] = [...WEB_LOOKS, ...WEB_REAL_LOOKS];
    for (const k of WEB_GOODS) {
      for (const l of [...GOODS_PREFER[k], ...GOODS_AVOID[k]])
        expect(all, `${k} ${l}`).toContain(l);
      for (const l of GOODS_PREFER[k]) expect(GOODS_AVOID[k], `${k} ${l}`).not.toContain(l);
    }
  });
});
