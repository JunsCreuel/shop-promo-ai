import { describe, expect, it } from "vitest";
import { formFor, situationById } from "../situations";
import { dropEcho, orderReply } from "./agentTalk";
import { genericShop, numbersIn, spokenAmounts } from "./understandCheck";
import { autoPlan, autoResult, prefillAnswers } from "./autoFill";
import { chatTurns, currentTurn, type ChatState } from "./chatFlow";
import {
  askTogether,
  blankAfter,
  exampleTogether,
  needsNow,
  readByRule,
  skippedAfter,
} from "./together";

const base: ChatState = {
  personal: false,
  brief: { industry: "cafe", situation: "cafe-order", content: "", extra: {} },
  name: "구름케이크",
  photoCount: 0,
  skipped: new Set(["content"]),
};
const planOf = (id: string) => {
  const s = situationById(id)!;
  return autoPlan(id, s.label, s.industry, formFor(s, s.industry));
};

describe("말로 적은 금액 · 되풀이하는 답", () => {
  it("9천원 · 3만 8천원 · 만오천원을 숫자로 읽고, 없는 금액은 여전히 버린다", () => {
    expect(spokenAmounts("9천원, 온기국밥")).toEqual(["9000"]);
    expect(spokenAmounts("3만 8천 원이요")).toEqual(["38000"]);
    expect(spokenAmounts("만오천원")).toEqual(["15000"]);
    expect(spokenAmounts("1만2500원")).toEqual(["12500"]);
    expect(spokenAmounts("12월 한 달만 해요 · 천천히 · 이만큼")).toEqual([]);
    expect(numbersIn("9000", "9천원")).toBe(true);
    expect(numbersIn("8000", "9천원")).toBe(false);
  });
  it("알아들었다는 말 · 만들겠다는 말은 빼고 답만 남긴다", () => {
    expect(dropEcho("국밥집의 신메뉴 순대국밥 포스터로 알아들었어요. 바로 만들어 드릴게요.")).toBe(
      "",
    );
    expect(
      orderReply("신메뉴 순대국밥 포스터 만들어줘", "순대국밥 포스터로 준비해 드릴게요."),
    ).toBe("");
    expect(orderReply("9천원이요, 사진 없어도 되나요?", "사진은 없어도 돼요.")).toBe(
      "사진은 없어도 돼요.",
    );
    expect(dropEcho("사진은 없어도 돼요. 가격은 9,000원으로 넣어 드릴게요.")).toBe(
      "사진은 없어도 돼요.",
    );
  });
});

describe("가게 이름", () => {
  it("업종을 부르는 말은 가게 이름으로 넣지 않는다", () => {
    expect(
      ["국밥집", "헬스장", "카페", "우리 가게", "고깃집", "동네 빵집"].filter(
        (x) => !genericShop(x),
      ),
    ).toEqual([]);
    expect(
      ["온기국밥", "힘찬짐", "구름과자점", "할머니집", "카페 온기", "파워짐"].filter(genericShop),
    ).toEqual([]);
  });
});

describe("빠진 것은 한 번에 묻는다 (한 줄이면 끝까지)", () => {
  it("'크리스마스 케이크 예약 포스터 만들어 줘' → 가격과 예약 마감만", () => {
    const plan = planOf("cafe-order");
    const needs = needsNow(
      chatTurns(base),
      base,
      plan,
      prefillAnswers(plan, { menuName: "크리스마스 케이크" }),
    );
    expect(needs.map((n) => n.label)).toEqual(["가격", "예약 마감"]);
    expect(askTogether(needs)).toBe("가격과 예약 마감은 어떻게 표기하길 원하시나요?");
    expect(exampleTogether(needs)).toBe("예) 38,000원, 5월 6일까지");
  });

  it("가게 이름을 모르면 같이 묻고, 같은 뜻의 날짜는 한 번만", () => {
    const s: ChatState = {
      ...base,
      name: "",
      brief: { ...base.brief, industry: "food", situation: "food-open" },
    };
    const plan = planOf("food-open");
    expect(needsNow(chatTurns(s), s, plan, {}).map((n) => n.label)).toEqual([
      "오픈 날짜",
      "가게 이름",
    ]);
  });

  it("다 알면 물을 것이 없다", () => {
    const s: ChatState = { ...base, brief: { ...base.brief, situation: "cafe-new" } };
    const plan = planOf("cafe-new");
    expect(
      needsNow(
        chatTurns(s),
        s,
        plan,
        prefillAnswers(plan, { menuName: "딸기 라떼", price: "6500" }),
      ),
    ).toEqual([]);
  });

  it("웹배너는 상품 · 혜택 · 기간 · 이름을 한 번에, 물은 뒤 빈 혜택 · 기간 · 조건은 다시 묻지 않는다", () => {
    const s: ChatState = {
      personal: false,
      web: true,
      brief: { industry: "", situation: "", content: "겨울 세일", extra: { place: "coupang" } },
      name: "",
      photoCount: 0,
      skipped: new Set(),
      offer: { benefit: "", period: "" },
    };
    expect(needsNow(chatTurns(s), s, null, {}).map((n) => n.label)).toEqual([
      "파는 상품",
      "혜택",
      "기간",
      "가게 이름",
    ]);
    const after = skippedAfter(chatTurns(s), { ...s, offer: { benefit: "20% 할인", period: "" } });
    expect([...after].sort()).toEqual(["cond", "period"]);
    expect(currentTurn(chatTurns(s), { ...s, skipped: after }, null).id).not.toBe("period");
  });

  it("가격은 없다고 하면 빈 채로 두고 문구가 깨지지 않는다", () => {
    const plan = planOf("food-lunch");
    // 판매가만 말함: 정가 자리 · 화살표 없이
    const said = prefillAnswers(plan, { menuName: "정식", price: "8000" });
    expect(autoResult(plan, { ...blankAfter(plan), ...said })).toMatchObject({
      content: "평일 점심 정식 8,000원",
      menu: { name: "정식", price: "8000" },
    });
    // 정가 → 판매가를 말함
    const cut = prefillAnswers(plan, { menuName: "정식", price: "8000", was: "9000" });
    expect(autoResult(plan, cut)).toMatchObject({
      content: "평일 점심 정식 9,000원 → 8,000원",
      menu: { name: "정식", price: "8000" },
    });
    expect(autoResult(plan, { ...blankAfter(plan), w0: "정식" }).content).toBe("평일 점심 정식");
  });

  it("횟수는 손님 글에 그 단위가 꼭 맞게 있을 때만 채운다", () => {
    expect(
      prefillAnswers(planOf("fitness-membership"), {
        said: "3개월 회원권 20% 할인 포스터 만들어 줘",
      }),
    ).toMatchObject({ w0: "3개월" });
    expect(
      prefillAnswers(planOf("cafe-stamp"), { said: "10잔 마시면 1잔 무료 쿠폰 포스터" }),
    ).toMatchObject({ w0: "10잔", w1: "1잔" });
    expect(prefillAnswers(planOf("cafe-stamp"), { said: "10잔 마시면 무료" })).toEqual({});
  });

  it("부탁 글이면 손님이 말하지 않은 조건은 넣지 않는다", () => {
    const planFor = (id: string, own: string) => {
      const x = situationById(id)!;
      return autoPlan(id, x.label, x.industry, formFor(x, x.industry), own);
    };
    const pt = planFor("fitness-pt", "PT 30% 할인");
    expect(autoResult(pt, blankAfter(pt), { benefit: "PT 30% 할인" })).toMatchObject({
      content: "PT 할인",
      benefit: "PT 30% 할인",
    });
    const drink = planFor("cafe-new", "겨울 신메뉴 딸기 라떼");
    expect(autoResult(drink, { ...blankAfter(drink), w0: "딸기 라떼" }).content).toBe(
      "겨울 딸기 라떼",
    );
    const sale = planFor("cafe-sale", "아메리카노 할인");
    expect(autoResult(sale, { ...blankAfter(sale), w0: "아메리카노" }).content).toBe(
      "아메리카노 할인",
    );
    expect(sale.asks.map((x) => x.kind)).toContain("benefit");
    expect(autoResult(planFor("cafe-sale", "아메리카노 1+1"), { w0: "아메리카노" }).content).toBe(
      "아메리카노 1+1",
    );
  });

  it("글 AI 가 답하지 못해도 가격 · 날짜는 읽는다", () => {
    expect(readByRule("38,000원이고 12월 20일까지요")).toMatchObject({
      price: "38000",
      date: "12월 20일",
    });
    expect(readByRule("9천원, 온기국밥")).toMatchObject({ price: "9000" });
  });
});
