import { describe, expect, it } from "vitest";
import { UNDERSTAND_OPEN, candidateTable, checkUnderstood, type UnderstandRaw } from "./understandCheck";

const raw = (o: Partial<UnderstandRaw>): UnderstandRaw => ({ industry: "", situation: "", goods: "", shopName: "", menuName: "", price: "", date: "", benefit: "", people: "", extra: [], fixes: [], ...o });
const none = { industry: "" as const, situation: "" };

/** P-023 2단계: 글 AI 는 칸 채우기만 — 표에 없는 id · 글에 없는 숫자 · 글에 없는 이름은 버린다 (지어 넣지 않음) */
describe("문답 칸 검사 (understandCheck)", () => {
  it("손님에게 열기 전에는 관리자만", () => {
    expect(UNDERSTAND_OPEN).toBe(false);
  });

  it("글에 있는 값만 채운다: 업종 · 상황 · 상품 · 메뉴 · 가격 · 날짜", () => {
    const text = "12월 1일 오픈하는 온기 국밥이에요. 포스터 만들고 싶어요. 대표 메뉴 돼지국밥 9,000원";
    const u = checkUnderstood(raw({ industry: "food", situation: "food-open", goods: "a2", shopName: "온기 국밥", menuName: "돼지국밥", price: "9000", extra: [{ key: "openDate", value: "12월 1일" }] }), text, none);
    expect(u).toMatchObject({ industry: "food", situation: "food-open", goods: "a2", shopName: "온기 국밥", menuName: "돼지국밥", price: "9000", extra: { openDate: "12월 1일" } });
  });

  it("지어낸 숫자 · 표에 없는 id · 글에 없는 이름은 버린다", () => {
    const text = "오픈 이벤트 포스터 만들고 싶어";
    const u = checkUnderstood(raw({ industry: "bakery", situation: "food-grand", goods: "flyer", price: "9900", benefit: "20% 할인", date: "12월 1일", menuName: "크루아상", extra: [{ key: "openDate", value: "12월 1일" }, { key: "nope", value: "x" }] }), text, none);
    expect(u).toEqual({});
  });

  it("이미 정한 업종 · 상황은 바꾸지 않고 그 상황 칸만 받는다", () => {
    const u = checkUnderstood(raw({ industry: "cafe", situation: "cafe-open", extra: [{ key: "off", value: "12월 24일" }, { key: "people", value: "30명" }] }), "회식 30명 12월 24일", { industry: "food", situation: "food-group" });
    expect(u.industry).toBeUndefined();
    expect(u.situation).toBeUndefined();
    expect(u.extra).toEqual({ people: "30명" });
  });

  it("오타는 칸에서 말없이 고치지 않고 확인 질문으로만 (글에 있는 낱말 · 새 숫자 없음 · 두 개까지)", () => {
    const text = "쯔위 오뎅탕 2,000원 새로 나왔어요";
    const u = checkUnderstood(raw({ menuName: "쯔유 오뎅탕", fixes: [{ from: "쯔위", to: "쯔유" }, { from: "없는말", to: "다른말" }, { from: "오뎅탕", to: "오뎅탕2" }] }), text, none);
    expect(u.menuName).toBeUndefined();
    expect(u.fixes).toEqual([{ from: "쯔위", to: "쯔유" }]);
  });

  it("글 AI 에게 주는 표는 열린 업종의 상황 id 와 칸 key (우리 표에서)", () => {
    const t = candidateTable("");
    expect(t).toContain("food-open");
    expect(t).toContain("openDate=오픈 날짜(날짜)");
    expect(t).toContain("# cafe");
    expect(candidateTable("fitness")).not.toContain("# food");
  });
});
