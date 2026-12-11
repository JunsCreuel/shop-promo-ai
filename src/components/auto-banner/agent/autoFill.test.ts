import { describe, expect, it } from "vitest";
import { autoPlan, autoResult, normalizeAnswer, prefillAnswers, wantsAuto } from "./autoFill";
import { formFor, situationById } from "../situations";

const plan = (id: string) => {
  const s = situationById(id)!;
  return autoPlan(id, s.label, s.industry, formFor(s, s.industry));
};

/** P-023 "알아서 정해 주세요": 표의 틀을 먼저 보여 주고 사실만 묻는다 — 지어 넣지 않음 */
describe("알아서 정해 주세요 (autoFill)", () => {
  it("알아서 · 모르겠어류 짧은 글만 알아본다", () => {
    expect(wantsAuto("모르겠어 그냥 알아서 해줘")).toBe(true);
    expect(wantsAuto("알아서 정해 주세요")).toBe(true);
    expect(wantsAuto("해물 순두부찌개 새로 나왔어요")).toBe(false);
  });

  it("틀은 우리 표 예시(이름꼴), 빈칸마다 사실을 묻는다 — 신메뉴: 메뉴 이름 · 가격 · 혜택(있으면)", () => {
    const p = plan("food-new");
    expect(p.parts).toEqual([
      "신메뉴 ",
      { blank: "메뉴 이름", ask: "어떤 메뉴로 제작을 원하시나요?" },
    ]);
    expect(p.asks.map((a) => [a.kind, a.ask, Boolean(a.optional)])).toEqual([
      ["menu", "어떤 메뉴로 제작을 원하시나요?", false],
      ["price", "가격은 어떻게 표기하길 원하시나요?", false],
      ["benefit", "혜택 추가를 원하시나요?", true],
    ]);
  });

  it("오픈 · 휴무 날짜는 무슨 날짜인지 밝혀 묻는다", () => {
    expect(plan("food-open").asks[0].ask).toBe("오픈 날짜는 어떻게 표기하길 원하시나요?");
    expect(plan("cafe-holiday").asks[0].ask).toBe("휴무 날짜는 어떻게 표기하길 원하시나요?");
    expect(plan("cafe-stamp").asks.map((a) => a.ask)).toEqual([
      "적립 개수는 어떻게 표기하길 원하시나요?",
      "무료 개수는 어떻게 표기하길 원하시나요?",
    ]);
  });

  it("답으로만 채운다: 숫자만 적으면 단위를 붙이고, 메뉴 칸 · 혜택 칸도 같이", () => {
    const p = plan("food-new");
    expect(autoResult(p, { w0: "쯔유 오뎅탕", price: "2000" })).toEqual({
      content: "신메뉴 쯔유 오뎅탕",
      menu: { name: "쯔유 오뎅탕", price: "2000" },
    });
    expect(
      autoResult(plan("food-lunch"), { w0: "김치찌개 정식", w1: "9000", w2: "7,000원" }).content,
    ).toBe("평일 점심 김치찌개 정식 9,000원 → 7,000원");
    expect(normalizeAnswer("percent", "예) 20%", "30")).toBe("30%");
    expect(normalizeAnswer("count", "예) 3개월", "6")).toBe("6개월");
    expect(normalizeAnswer("date", "예) 11월 30일", "12월 1일")).toBe("12월 1일");
  });

  it("예시 줄이 없는 홍보는 홍보 이름 한 줄", () => {
    expect(plan("food-delivery").parts).toEqual([situationById("food-delivery")!.label]);
  });
});

describe("알아들은 사실로 빈칸 먼저 채우기 (prefillAnswers)", () => {
  it("오픈 부탁 글: 날짜는 채우고, 없는 것은 비워 둔다 (지어 넣지 않음)", () => {
    const p = plan("food-open");
    expect(prefillAnswers(p, { date: "12월 1일", menuName: "오뎅탕", price: "2000" })).toEqual({
      w0: "12월 1일",
    });
    expect(autoResult(p, prefillAnswers(p, { date: "12월 1일" })).content).toBe("12월 1일 오픈");
    const n = plan("food-new");
    expect(prefillAnswers(n, { menuName: "쯔유 오뎅탕", price: "2000" })).toEqual({
      w0: "쯔유 오뎅탕",
      price: "2000",
    });
    expect(prefillAnswers(plan("food-sale"), { benefit: "30% 할인" })).toMatchObject({ w1: "30%" });
  });
});

/** P-029 A 3 (2026-12-01 손님 시험 "PT 2회 무료"가 빠짐): 틀에 무료 · 할인이 있어도 글에서 들은 혜택은 버리지 않는다 */
describe("들은 혜택 (P-029 A)", () => {
  it("틀이 혜택을 묻지 않아도 글에서 들은 혜택은 혜택 칸으로", () => {
    const p = plan("fitness-trial");
    expect(p.asks.some((a) => a.kind === "benefit")).toBe(false);
    expect(autoResult(p, { w0: "1회" }, { benefit: "PT 2회 무료" }).benefit).toBe("PT 2회 무료");
    // 이미 넣을 글에 들어간 혜택은 두 번 넣지 않음
    expect(
      autoResult(plan("food-sale"), { w0: "오뎅탕", w1: "30%" }, { benefit: "30%" }).benefit,
    ).toBeUndefined();
  });
});

/** P-029 A 후속 3 (2026-12-01 운영: 예시 틀이 없는 "메뉴판·가격표"에서 넣을 글이 상황 이름 그대로) */
describe("예시 틀이 없는 홍보 (P-029 A 후속 3)", () => {
  it("손님 글이 있으면 상황 이름 대신 손님 글", () => {
    const s = situationById("food-price")!;
    const p = autoPlan(
      s.id,
      s.label,
      "food",
      formFor(s, "food"),
      "순대국밥 9,000원에서 8,000원으로 내렸어요",
    );
    expect(p.parts).toEqual(["순대국밥 9,000원에서 8,000원으로 내렸어요"]);
    expect(autoResult(p, {}).content).toBe("순대국밥 9,000원에서 8,000원으로 내렸어요");
    // 손님 글이 없으면 예전처럼 홍보 이름
    expect(autoPlan(s.id, s.label, "food", formFor(s, "food")).parts).toEqual([s.label]);
  });
});

/** 2026-12-08 대표: 정가 → 판매가를 말했는데 할인율을 또 묻고, 답하면 확인 카드에서 정가가 빠졌음 */
describe("정가 → 판매가를 말했으면 할인율을 묻지 않는다", () => {
  const s = situationById("skin-anniversary")!;
  const said = "에스테틱 얼굴 관리 정가 8만원에서 64,000원으로 할인 포스터 만들어 줘";
  it("틀의 할인율 빈칸을 빼고, 혜택은 들은 금액 쌍", () => {
    const p = autoPlan(
      s.id,
      s.label,
      s.industry,
      formFor(s, s.industry),
      "얼굴 관리 정가 8만원에서 64,000원으로 할인",
      "",
      said,
    );
    expect(p.asks.some((a) => a.kind === "percent")).toBe(false);
    const r = autoResult(
      p,
      { w0: "얼굴 관리", price: "64000" },
      { benefit: "80,000원 → 64,000원" },
    );
    expect(r.content).toBe("얼굴 관리 할인");
    expect(r.benefit).toBe("80,000원 → 64,000원");
  });
  it("할인율을 같이 말했거나 금액 쌍이 없으면 예전처럼", () => {
    const withPct = autoPlan(
      s.id,
      s.label,
      s.industry,
      formFor(s, s.industry),
      "",
      "",
      "얼굴 관리 정가 8만원에서 20% 할인해 64,000원",
    );
    expect(withPct.asks.some((a) => a.kind === "percent")).toBe(true);
    const plain = autoPlan(
      s.id,
      s.label,
      s.industry,
      formFor(s, s.industry),
      "",
      "",
      "얼굴 관리 할인 포스터 만들어 줘",
    );
    expect(plain.asks.some((a) => a.kind === "percent")).toBe(true);
  });
});
