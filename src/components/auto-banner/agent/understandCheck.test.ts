import { describe, expect, it } from "vitest";
import {
  UNDERSTAND_OPEN,
  candidateTable,
  checkUnderstood,
  fakesDiscount,
  goodsIn,
  isRequest,
  type UnderstandRaw,
} from "./understandCheck";

const raw = (o: Partial<UnderstandRaw>): UnderstandRaw => ({
  industry: "",
  situation: "",
  goods: "",
  shopName: "",
  menuName: "",
  price: "",
  date: "",
  benefit: "",
  people: "",
  extra: [],
  fixes: [],
  ...o,
});
const none = { industry: "" as const, situation: "" };

/** P-023 2단계: 글 AI 는 칸 채우기만 — 표에 없는 id · 글에 없는 숫자 · 글에 없는 이름은 버린다 (지어 넣지 않음) */
describe("문답 칸 검사 (understandCheck)", () => {
  it("피부과는 에스테틱이 아니라 병원 시술 홍보", () => {
    const u = checkUnderstood(
      raw({ industry: "skin", situation: "skin-new", goods: "a2", menuName: "초음파 리프팅" }),
      "피부과 초음파 리프팅 포스터 만들어 줘",
      none,
    );
    expect(u).toMatchObject({
      industry: "clinic",
      situation: "clinic-treatment",
      extra: { treatment: "초음파 리프팅" },
    });
    expect(u.menuName).toBeUndefined();
    expect(
      checkUnderstood(
        raw({ industry: "skin", situation: "skin-new", menuName: "수분 관리" }),
        "에스테틱 수분 관리 포스터",
        none,
      ).industry,
    ).toBe("skin");
  });
  it("관리 이름에 몸 부위까지 ('등 관리'의 '등'은 '그 밖에'가 아님)", () => {
    const menu = (menuName: string, text: string) =>
      checkUnderstood(raw({ industry: "skin", situation: "skin-price", menuName }), text, none)
        .menuName;
    expect(menu("관리 60분", "에스테틱 등 관리 60분 70,000원 포스터 만들어 줘")).toBe(
      "등 관리 60분",
    );
    expect(menu("등 관리 60분", "에스테틱 등 관리 60분 70,000원")).toBe("등 관리 60분");
    expect(menu("수분 관리", "얼굴 수분 관리 50,000원")).toBe("수분 관리");
  });
  it('손님에게 엶 (2026-12-01 대표 "손님이 문답하는 형식")', () => {
    expect(UNDERSTAND_OPEN).toBe(true);
  });

  it("글에 있는 값만 채운다: 업종 · 상황 · 상품 · 메뉴 · 가격 · 날짜", () => {
    const text =
      "12월 1일 오픈하는 온기 국밥이에요. 포스터 만들고 싶어요. 대표 메뉴 돼지국밥 9,000원";
    const u = checkUnderstood(
      raw({
        industry: "food",
        situation: "food-open",
        goods: "a2",
        shopName: "온기 국밥",
        menuName: "돼지국밥",
        price: "9000",
        extra: [{ key: "openDate", value: "12월 1일" }],
      }),
      text,
      none,
    );
    expect(u).toMatchObject({
      industry: "food",
      situation: "food-open",
      goods: "a2",
      shopName: "온기 국밥",
      menuName: "돼지국밥",
      price: "9000",
      extra: { openDate: "12월 1일" },
    });
  });

  it("이름 앞에 붙은 업종 말까지 가게 이름 (글에 적힌 대로)", () => {
    const name = (shopName: string, text: string) =>
      checkUnderstood(raw({ shopName }), text, none).shopName;
    expect(name("온도", "카페 온도 말차라떼 5800원 신메뉴 포스터")).toBe("카페 온도");
    expect(name("카페 온도", "카페 온도 말차라떼 5800원")).toBe("카페 온도");
    expect(name("온기국밥", "국밥집 온기국밥 9000원")).toBe("온기국밥");
  });

  it("지어낸 숫자 · 표에 없는 id · 글에 없는 이름은 버린다", () => {
    const text = "오픈 이벤트 포스터 만들고 싶어";
    const u = checkUnderstood(
      raw({
        industry: "bakery",
        situation: "food-grand",
        goods: "flyer",
        price: "9900",
        benefit: "20% 할인",
        date: "12월 1일",
        menuName: "크루아상",
        extra: [
          { key: "openDate", value: "12월 1일" },
          { key: "nope", value: "x" },
        ],
      }),
      text,
      none,
    );
    // 글에 있는 "포스터"만 남는다 (상품은 글 낱말로)
    expect(u).toEqual({ goods: "a2" });
  });

  it("이미 정한 업종 · 상황은 바꾸지 않고 그 상황 칸만 받는다", () => {
    const u = checkUnderstood(
      raw({
        industry: "cafe",
        situation: "cafe-open",
        extra: [
          { key: "off", value: "12월 24일" },
          { key: "people", value: "30명" },
        ],
      }),
      "회식 30명 12월 24일",
      { industry: "food", situation: "food-group" },
    );
    expect(u.industry).toBeUndefined();
    expect(u.situation).toBeUndefined();
    expect(u.extra).toEqual({ people: "30명" });
  });

  it("오타는 칸에서 말없이 고치지 않고 확인 질문으로만 (글에 있는 낱말 · 새 숫자 없음 · 두 개까지)", () => {
    const text = "쯔위 오뎅탕 2,000원 새로 나왔어요";
    const u = checkUnderstood(
      raw({
        menuName: "쯔유 오뎅탕",
        fixes: [
          { from: "쯔위", to: "쯔유" },
          { from: "없는말", to: "다른말" },
          { from: "오뎅탕", to: "오뎅탕2" },
        ],
      }),
      text,
      none,
    );
    expect(u.menuName).toBeUndefined();
    expect(u.fixes).toEqual([{ from: "쯔위", to: "쯔유" }]);
  });

  it("글 AI 에게 주는 표는 열린 업종의 상황 id 와 칸 key (우리 표에서)", () => {
    const t = candidateTable("");
    expect(t).toContain("food-open");
    expect(t).toContain("openDate=오픈 날짜(날짜)");
    expect(t).toContain("# cafe");
    // 업종을 알아도 다른 업종 표를 준다 (P-029 A 1 — 글에 다른 업종이 적히면 글이 이김)
    expect(candidateTable("fitness").startsWith("# fitness")).toBe(true);
  });
});

/** 2026-11-29 운영 시험(관리자 1건)에서 찾은 것 */
describe("부탁 글 · 만들 것 (운영 시험)", () => {
  it("글 AI 가 상품을 빠뜨려도 글에 '포스터'가 있으면 포스터 (오픈 안내 추천 전단지로 바뀌지 않게)", () => {
    expect(goodsIn("오픈 이벤트 포스터 만들고 싶어")).toBe("a2");
    expect(goodsIn("전단지랑 포스터")).toBe("a4");
    expect(goodsIn("인스타에 올릴 거")).toBe("sns");
    expect(goodsIn("오뎅탕 2,000원")).toBeUndefined();
    expect(checkUnderstood(raw({}), "12월 1일 오픈 포스터 만들고 싶어", none).goods).toBe("a2");
  });
  it("부탁 글은 홍보물에 넣을 글이 아니다 (그대로 넣으면 포스터에 '만들고 싶어'가 찍힘)", () => {
    expect(
      isRequest(
        "12월 1일 오픈하는 쯔위 오뎅바예요. 오픈 이벤트 포스터 만들고 싶어, 오뎅탕 2,000원",
      ),
    ).toBe(true);
    expect(isRequest("알아서 해줘")).toBe(true);
    expect(isRequest("겨울 한정 굴국밥 11,000원")).toBe(false);
  });
});

/** P-029 A 1 (2026-12-01 손님 시험): 업종이 정해져 있어도 글에 다른 업종이 분명하면 글이 이긴다 */
describe("글에서 읽은 업종 (P-029 A)", () => {
  it("글 AI 에게는 늘 열린 업종 전부를 보여 준다 (지금 업종이 먼저)", () => {
    const t = candidateTable("cafe");
    expect(t.indexOf("# cafe")).toBe(0);
    expect(t).toContain("# fitness");
    expect(t).toContain("fitness-pt");
  });
  it("글에 그 업종 낱말이 있으면 업종 · 상황을 바꾼다", () => {
    const u = checkUnderstood(
      raw({ industry: "fitness", situation: "fitness-pt" }),
      "PT 10회 등록하면 첫 달 20% 할인",
      { industry: "cafe", situation: "cafe-new" },
    );
    expect(u).toMatchObject({ industry: "fitness", situation: "fitness-pt" });
  });
});

/** P-029 A 후속 1 (2026-12-01 운영 시험 "신규 등록하면 PT 2회 무료"가 "회원권 할인"으로 잡혀 지어낸 할인이 붙음) */
describe("할인을 말하지 않은 글 (P-029 A 후속)", () => {
  it("글에 할인 낱말이 없으면 할인 상황(회원권 할인 · PT 할인)을 고르지 않는다", () => {
    const text = "힘난짐 헬스장 12월 신규 등록하면 PT 2회 무료 포스터 만들어 주세요";
    expect(
      checkUnderstood(raw({ industry: "fitness", situation: "fitness-membership" }), text, none)
        .situation,
    ).toBeUndefined();
    expect(
      checkUnderstood(raw({ industry: "fitness", situation: "fitness-pt" }), text, none).situation,
    ).toBeUndefined();
    expect(fakesDiscount("fitness-membership", text)).toBe(true);
    // 할인을 적었으면 그대로
    expect(
      checkUnderstood(
        raw({ industry: "fitness", situation: "fitness-membership" }),
        "3개월 회원권 20% 할인",
        none,
      ).situation,
    ).toBe("fitness-membership");
    expect(fakesDiscount("cafe-sale", "아메리카노 1+1")).toBe(false);
    expect(fakesDiscount("fitness-trial", text)).toBe(false);
  });
});

describe("가격을 내린 글 (P-029 A 후속 3)", () => {
  it("'A원에서 B원으로 내렸어요'면 할인 상황을 고를 수 있다", () => {
    const text = "온기 국밥 순대국밥 9,000원에서 8,000원으로 내렸어요 포스터";
    expect(fakesDiscount("food-sale", text)).toBe(false);
    expect(
      checkUnderstood(raw({ industry: "food", situation: "food-sale" }), text, none).situation,
    ).toBe("food-sale");
  });
});
