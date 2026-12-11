import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_BRIEF } from "./brief";
import { EMPTY_SHOP } from "./options";
import {
  ORDER_DRAFT_MS,
  clearLoginReturn,
  clearOrderDraft,
  markLoginReturn,
  orderDraftName,
  peekLoginReturn,
  readFormDraft,
  readOrderDraft,
  saveFormDraft,
  saveOrderDraft,
} from "./formDraft";

function fakeStorage(mem: Map<string, string>) {
  return {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
}

const tabMem = new Map<string, string>();
const deviceMem = new Map<string, string>();
beforeEach(() => {
  tabMem.clear();
  deviceMem.clear();
  (globalThis as { sessionStorage?: unknown }).sessionStorage = fakeStorage(tabMem);
  (globalThis as { localStorage?: unknown }).localStorage = fakeStorage(deviceMem);
});

const shop = {
  ...EMPTY_SHOP,
  name: "소금길 빵집",
  phone: "010-0000-0000",
  menus: [{ name: "아메리카노", price: "4500" }],
  photo: "data:image/jpeg;base64,AAAA",
};
const brief = {
  ...EMPTY_BRIEF,
  industry: "cafe" as const,
  content: "겨울 한정 유자 에이드",
  address: "부산 어딘가 1",
};

/** 2026-11-25 컨설팅 P0-2: 카페 → 소금길 빵집 → 아메리카노 4,500원 → 메뉴판 → 뒤로 → 주문서가 그대로여야 함 */
describe("탭 초안", () => {
  it("상호·업종·메뉴·고른 상품·목적을 저장했다가 그대로 돌려준다 (사진은 빼고)", () => {
    saveFormDraft({ shop, brief, mode: "shop", size: "sns45", purpose: "price" });
    const d = readFormDraft();
    expect(d?.shop.name).toBe("소금길 빵집");
    expect(d?.shop.menus).toEqual([{ name: "아메리카노", price: "4500" }]);
    expect(d?.shop.photo).toBeNull();
    expect(d?.brief.industry).toBe("cafe");
    expect(d?.mode).toBe("shop");
    expect(d?.size).toBe("sns45");
    expect(d?.purpose).toBe("price");
  });

  it("없거나 깨졌으면 null, 모르는 목적은 버린다", () => {
    expect(readFormDraft()).toBeNull();
    tabMem.set("promo:create-draft", "{not json");
    expect(readFormDraft()).toBeNull();
    tabMem.set(
      "promo:create-draft",
      JSON.stringify({ v: 1, shop, brief, mode: "shop", purpose: "hack" }),
    );
    expect(readFormDraft()?.purpose).toBeUndefined();
  });
});

// P-013 ①: 로그인 전 "만들기" → 로그인 → 돌아오면 적은 것 그대로 2단계부터
describe("로그인 왕복", () => {
  it("초안은 그대로, 돌아온 표시와 사진은 한 번 읽고 지운다", () => {
    saveFormDraft({ shop, brief: { ...brief, situation: "new-menu" }, mode: "shop" });
    expect(peekLoginReturn()).toBeNull();
    markLoginReturn(["blob:http://localhost/1"], ["data:image/jpeg;base64,BBBB"]);
    expect(peekLoginReturn()).toEqual({
      photos: ["blob:http://localhost/1"],
      docs: ["data:image/jpeg;base64,BBBB"],
      logos: [],
    });
    // 같은 화면이 두 번 그려져도(개발 모드) 같은 값
    expect(peekLoginReturn()?.photos).toHaveLength(1);
    clearLoginReturn();
    expect(peekLoginReturn()).toBeNull();
    expect(readFormDraft()?.brief.situation).toBe("new-menu");
  });

  it("사진은 보관함에 넣지 않는다 (브라우저 안 주소·큰 글)", () => {
    markLoginReturn(["blob:http://localhost/1"], []);
    expect([...tabMem.values(), ...deviceMem.values()].some((v) => v.includes("blob:"))).toBe(
      false,
    );
    clearLoginReturn();
  });
});

// P-013 ②: 탭을 닫아도 계정별 7일, 전화·주소는 빼고
describe("이어서 만들기", () => {
  const NOW = 1_800_000_000_000;

  it("같은 계정이면 7일 동안 돌려준다 (전화·주소·사진은 빼고)", () => {
    saveOrderDraft("u1", { shop, brief, mode: "shop", size: "a2" }, NOW);
    const d = readOrderDraft("u1", NOW + ORDER_DRAFT_MS - 1);
    expect(d?.shop.name).toBe("소금길 빵집");
    expect(d?.brief.content).toBe("겨울 한정 유자 에이드");
    expect(d?.size).toBe("a2");
    // P-019 ② 팀장 점검: 대화형 확인 차례의 메뉴·가격도 이어서 만들기에 남는다
    expect(d?.shop.menus).toEqual([{ name: "아메리카노", price: "4500" }]);
    expect(d?.shop.phone).toBe("");
    expect(d?.brief.address).toBe("");
    expect(d?.shop.photo).toBeNull();
    const raw = [...deviceMem.values()].join("");
    expect(raw).not.toContain("010-0000-0000");
    expect(raw).not.toContain("부산 어딘가");
    expect(orderDraftName("u1", NOW)).toBe("소금길 빵집");
  });

  it("로그인 전 화면은 보지도 지우지도 않는다", () => {
    saveOrderDraft("u1", { shop, brief, mode: "shop" }, NOW);
    expect(orderDraftName("", NOW)).toBeNull();
    expect(readOrderDraft("u1", NOW)?.shop.name).toBe("소금길 빵집");
  });

  it("다른 계정으로 로그인하면 이전 계정 초안을 그 자리에서 지운다 (공용 PC)", () => {
    saveOrderDraft("u1", { shop, brief, mode: "shop" }, NOW);
    expect(orderDraftName("u2", NOW)).toBeNull();
    expect(deviceMem.size).toBe(0);
    expect(readOrderDraft("u1", NOW)).toBeNull();
  });

  it("7일이 지나면 지운다", () => {
    saveOrderDraft("u1", { shop, brief, mode: "shop" }, NOW);
    expect(readOrderDraft("u1", NOW + ORDER_DRAFT_MS)).toBeNull();
    expect(deviceMem.size).toBe(0);
  });

  it("로그인 전(계정 없음)은 두지 않고, 지우면 없다", () => {
    saveOrderDraft("", { shop, brief, mode: "shop" }, NOW);
    expect(deviceMem.size).toBe(0);
    saveOrderDraft("u1", { shop, brief, mode: "shop" }, NOW);
    clearOrderDraft();
    expect(readOrderDraft("u1", NOW)).toBeNull();
  });
});
