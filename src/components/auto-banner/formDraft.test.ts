import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_BRIEF } from "./brief";
import { EMPTY_SHOP } from "./options";
import { clearLoginReturn, markLoginReturn, peekLoginReturn, readFormDraft, saveFormDraft } from "./formDraft";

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

  // P-013 ①: 로그인 전 "만들기" → 로그인 → 돌아오면 적은 것 그대로 2단계부터
  it("로그인 왕복: 초안은 그대로, 돌아온 표시와 사진은 한 번 읽고 지운다", () => {
    saveFormDraft({ ...EMPTY_SHOP, name: "소금길 빵집" }, { ...EMPTY_BRIEF, industry: "cafe", situation: "new-menu" }, "shop");
    expect(peekLoginReturn()).toBeNull();
    markLoginReturn(["blob:http://localhost/1"], ["data:image/jpeg;base64,BBBB"]);
    expect(peekLoginReturn()).toEqual({ photos: ["blob:http://localhost/1"], docs: ["data:image/jpeg;base64,BBBB"] });
    // 같은 화면이 두 번 그려져도(개발 모드) 같은 값
    expect(peekLoginReturn()?.photos).toHaveLength(1);
    clearLoginReturn();
    expect(peekLoginReturn()).toBeNull();
    expect(readFormDraft()?.shop.name).toBe("소금길 빵집");
    expect(readFormDraft()?.brief.situation).toBe("new-menu");
  });

  it("사진은 탭 보관함에 넣지 않는다 (브라우저 안 주소·큰 글)", () => {
    markLoginReturn(["blob:http://localhost/1"], []);
    expect([...mem.values()].some((v) => v.includes("blob:"))).toBe(false);
    clearLoginReturn();
  });
});
