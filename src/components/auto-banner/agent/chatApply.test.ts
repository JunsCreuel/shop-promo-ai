import { describe, expect, it } from "vitest";
import { EMPTY_BRIEF } from "../brief";
import { EMPTY_SHOP } from "../options";
import { freshStart, goodsAfterPick, planUnderstood, type UnderstandCtx } from "./chatApply";
import { carryFrom, mergeCarry } from "./carryOver";
import { formFor, situationById } from "../situations";

const open = () => null;
const ctx = (o: Partial<UnderstandCtx> = {}): UnderstandCtx => ({
  brief: { industry: "", situation: "", extra: {} },
  shop: { menus: [{ name: "", price: "" }], benefit: "", period: "" },
  size: "a2",
  sizeLock: open,
  goodsTouched: false,
  carried: {},
  ...o,
});

/** P-029 A — 2026-12-01 손님 시험 10가지에서 찾은 만들기 문답 결함 */
describe("P-029 A 1: 새로 만들기 · 글에서 읽은 업종", () => {
  it("새로 만들기는 업종 · 가게 이름 · 적은 값을 비운다 (가게 이름은 마이페이지 이름으로 돌아가 다시 확인받음)", () => {
    const b = { ...EMPTY_BRIEF, industry: "cafe" as const, situation: "cafe-new", content: "딸기 라떼", address: "강남구 1" };
    const s = { ...EMPTY_SHOP, name: "지난번 카페", phone: "02-1", menus: [{ name: "딸기 라떼", price: "6000" }], benefit: "1+1" };
    const f = freshStart(b, s, "온기 국밥");
    expect(f.brief).toEqual({ ...EMPTY_BRIEF, address: "강남구 1" });
    expect(f.shop).toEqual({ ...EMPTY_SHOP, name: "온기 국밥", phone: "02-1" });
    expect(freshStart(b, s, "").shop.name).toBe("");
  });

  it("글에서 읽은 업종이 지금 업종을 이긴다 (지난 업종의 홍보는 비우고 새 업종 홍보로)", () => {
    const p = planUnderstood({ industry: "fitness", situation: "fitness-pt" }, "PT 10회 등록하면 2회 더", ctx({ brief: { industry: "cafe", situation: "cafe-new", extra: {} } }));
    expect(p.brief).toMatchObject({ industry: "fitness", situation: "fitness-pt" });
  });
});

describe("P-029 A 3: 웹배너 부탁 글", () => {
  it("부탁 글은 넣을 글이 아니지만 말풍선에 그대로 남도록 web 부탁으로 돌려준다 · 올릴 곳과 이벤트는 글 낱말로", () => {
    const p = planUnderstood({ goods: "web" }, "배민 가게 배너로 쿠폰 이벤트 웹배너 만들어 줘", ctx());
    expect(p.request).toBe("web");
    expect(p.brief.content).toBe("");
    expect(p.brief.extra?.webPlace).toBe("delivery");
    expect(p.brief.situation).toBe("web-coupon");
  });

  it("'직접 쓸게요'로 손님이 쓴 글은 부탁 글로 보지 않는다", () => {
    const p = planUnderstood({ goods: "a2" }, "12월 8일 오픈 포스터", ctx({ ownWords: true }));
    expect(p.request).toBeNull();
    expect(p.brief.content).toBeUndefined();
  });
});

describe("P-029 A 4: 중간에 고친 값이 글에", () => {
  it("홍보를 모를 때 글 AI 가 읽은 날짜를 기간 칸에 넣지 않고, 홍보를 고르면 그 날짜 칸에 채워 글과 묶는다", () => {
    const text = "다음 주 월요일 오픈해요";
    const p = planUnderstood({ date: "다음 주 월요일" }, text, ctx({ brief: { industry: "food", situation: "", extra: {} } }));
    expect(p.shop.period).toBeUndefined();
    expect(p.merged).toBeNull();
    // 홍보(오픈)를 고르면: 규칙 값 + 글 AI 가 들은 값
    const c = { ...carryFrom("food-open", text), ...p.heard };
    const m = mergeCarry(c, {}, { menus: [], benefit: "", period: "" }, {}, formFor(situationById("food-open"), "food"));
    expect(m.extra?.openDate).toBe("다음 주 월요일");
    expect(m.filled).toContain("date");
  });

  it("글 AI 가 날짜를 상황 칸(extra)으로만 줘도 날짜로 묶는다", () => {
    const text = "다음 주 월요일 오픈해요";
    const p = planUnderstood({ situation: "food-open", industry: "food", extra: { openDate: "다음 주 월요일" } }, text, ctx());
    expect(p.merged?.filled).toContain("date");
    expect(p.carry.date).toBe("다음 주 월요일");
  });
});

describe("P-029 A 5: 상품이 말없이 바뀌지 않게", () => {
  it("글 AI 가 홍보를 골라 추천 상품으로 바꾸면 무엇에서 무엇으로 바꿨는지 돌려준다 (화면에 보이게)", () => {
    const p = planUnderstood({ industry: "food", situation: "food-open" }, "12월 8일 오픈해요", ctx());
    expect(p.size).toBe("a4");
    expect(p.goodsSwap).toEqual({ from: "a2", to: "a4" });
  });
  it("글에 상품을 말했거나 손님이 고른 상품이면 바꾸지 않는다", () => {
    expect(planUnderstood({ industry: "food", situation: "food-open", goods: "a2" }, "오픈 포스터", ctx()).goodsSwap).toBeUndefined();
    expect(planUnderstood({ industry: "food", situation: "food-open" }, "오픈", ctx({ goodsTouched: true })).size).toBeUndefined();
  });
  it("홍보 칩을 고를 때도: 손님이 고른 상품이면 그대로, 추천으로 바꿀 때만 새 상품", () => {
    expect(goodsAfterPick(undefined, "food-open", "a2", false, open)).toBe("a4");
    expect(goodsAfterPick(undefined, "food-open", "a4", false, open)).toBeNull();
    expect(goodsAfterPick(undefined, "food-open", "a2", true, open)).toBeNull();
    // 앞 홍보의 추천과 지금 상품이 다르면 손님이 고른 것
    expect(goodsAfterPick("food-new", "food-open", "sns", false, open)).toBeNull();
    // 잠긴 상품이면 포스터
    expect(goodsAfterPick(undefined, "food-open", "sns", false, (id) => (id === "a4" ? "유료 전용" : null))).toBe("a2");
  });
});
