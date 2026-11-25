import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_BRIEF } from "./brief";
import { EMPTY_SHOP } from "./options";
import { readFormDraft, saveFormDraft } from "./formDraft";

/** 2026-11-25 컨설팅 P0-2: 카페 → 소금길 빵집 → 아메리카노 4,500원 → 메뉴판 → 뒤로 → 주문서가 그대로여야 함 */
describe("주문서 초안 보관", () => {
  const mem = new Map<string, string>();
  beforeEach(() => {
    mem.clear();
    (globalThis as { sessionStorage?: unknown }).sessionStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  });

  it("상호·업종·메뉴를 저장했다가 그대로 돌려준다 (사진은 빼고)", () => {
    const shop = { ...EMPTY_SHOP, name: "소금길 빵집", menus: [{ name: "아메리카노", price: "4500" }], photo: "data:image/jpeg;base64,AAAA" };
    saveFormDraft(shop, { ...EMPTY_BRIEF, industry: "cafe", content: "겨울 한정 유자 에이드" }, "shop");
    const d = readFormDraft();
    expect(d?.shop.name).toBe("소금길 빵집");
    expect(d?.shop.menus).toEqual([{ name: "아메리카노", price: "4500" }]);
    expect(d?.shop.photo).toBeNull();
    expect(d?.brief.industry).toBe("cafe");
    expect(d?.mode).toBe("shop");
  });

  it("없거나 깨졌으면 null", () => {
    expect(readFormDraft()).toBeNull();
    mem.set("promo:create-draft", "{not json");
    expect(readFormDraft()).toBeNull();
  });
});
