import { describe, expect, it } from "vitest";
import { FIRST_PRICE, PRICE_ITEMS, SUB_EXTRAS, SUB_ITEM_DISCOUNT, SUB_PLANS, SUB_TERMS, subMonthly, itemCostWon, ACTION_COST_WON, ANNUAL_LABEL, CREDIT_COST, CREDIT_USES, PLAN_CARDS, annualMonthlyPrice, annualPrice, SINGLE_PURCHASES, bundleCredits, cardsCost, lowestPaidPrice, parsePlan, perkLabel, perkLockedMessage, planCard, storedPlanIds, type CreditAction } from "./plans";

/**
 * 요금제 표가 서로 맞는지 (2026-11-18 스타터·프로·울트라로 바꾸면서):
 * 한 달 크레딧 = 꾸러미 합, 건당 구매 크레딧 = 홍보물 1장 + 수정 횟수 (+ 인쇄용 고화질), 추가 크레딧은 요금제보다 크레딧 단가가 비쌈,
 * 크레딧을 크레딧당 원가가 가장 비싼 곳에 다 써도 마진이 하한 이상.
 */

/** 순매출 = 부가세 10% · 결제 수수료 3.3% 뺀 값 */
const net = (price: number) => (price / 1.1) * (1 - 0.033);
/** 크레딧 1개당 원가가 가장 비싼 작업 (새 디자인은 쿠폰으로 따라오는 첫 마무리·검수까지 원가에 넣음) */
const perCredit = (a: CreditAction) => (a === "analyze" ? ACTION_COST_WON.analyze + ACTION_COST_WON.finish + ACTION_COST_WON.review : a === "cards" ? ACTION_COST_WON.cards + ACTION_COST_WON.image : ACTION_COST_WON[a]) / CREDIT_COST[a];
/** 무료 체험 2장(fullTrial)은 무료 체험에만 있어 유료 요금제 마진 계산에서 뺀다 (2026-11-19) */
const worstPerCredit = Math.max(...(Object.keys(CREDIT_COST) as CreditAction[]).filter((a) => a !== "fullTrial").map(perCredit));
const worstMargin = (price: number, credits: number) => 1 - (credits * worstPerCredit) / net(price);

describe("요금제 표", () => {
  const paid = PLAN_CARDS.filter((p) => p.price);

  it.each(paid.map((p) => [p.name, p] as const))("%s: 한 달 크레딧 = 꾸러미 합", (_, p) => {
    expect(p.credits).toBe(bundleCredits(p.bundle));
  });

  it("무료 체험은 홍보물 1장(디자인 2장)을 만들 수 있다", () => {
    const free = planCard("free");
    expect(free.credits).toBeGreaterThanOrEqual(bundleCredits(free.bundle));
    expect(free.bundle.trial).toBe(1);
    expect(free.credits).toBe(CREDIT_COST.fullTrial);
  });

  it("건당 구매 크레딧 = 홍보물 1장(또는 카드뉴스 한 세트) + 적힌 수정 횟수 (+ 인쇄용 고화질 한 번)", () => {
    for (const s of SINGLE_PURCHASES) {
      const edits = Number(/(?:수정|다시 그리기|다른 디자인 받기|한 칸 다시 받기) (\d+)번/.exec(s.lines.join(" "))?.[1] ?? 0);
      const base = s.id === "single_cards" ? cardsCost(6) : CREDIT_COST.full;
      const upscale = s.id === "single_print" ? CREDIT_COST.upscale : 0;
      expect(s.credits).toBe(base + edits * (s.id === "single_cards" ? CREDIT_COST.edit : CREDIT_COST.redraw) + upscale);
    }
  });

  it("추가 1,000크레딧은 그 요금제보다 크레딧 단가가 비싸다", () => {
    for (const p of paid) {
      if (!p.topUp || !p.price) continue;
      expect(p.topUp / 1000).toBeGreaterThan(p.price / p.credits);
    }
  });

  it("다시 그리는 비용까지 넣어 크레딧을 가장 비싼 곳에 다 써도 마진 하한 이상 (요금제 68% · 추가 크레딧·건당 67%)", () => {
    // 2026-11-20 사용자 결정: 스타터 15,900 · 프로 49,900 (약 69%), 건당 5,900 · 8,900 (약 68 · 72%), 추가 1,000크레딧 둘 다 7,900 (약 70%)
    expect(worstPerCredit).toBeGreaterThan(2); // 그림 한 장 = 렌더 × 평균 시도 횟수가 원가에 들어 있다
    for (const p of paid) if (p.price) expect(worstMargin(p.price, p.credits)).toBeGreaterThanOrEqual(0.68);
    for (const p of paid) if (p.topUp) expect(worstMargin(p.topUp, 1000)).toBeGreaterThanOrEqual(0.67);
    for (const s of SINGLE_PURCHASES) expect(worstMargin(s.price, s.credits)).toBeGreaterThanOrEqual(0.67);
  });

  it("울트라는 가격을 적지 않는다 (별도 문의)", () => {
    expect(planCard("ultra").price).toBeNull();
  });
});

describe("등급 읽기", () => {
  it("예전 이름(라이트·스탠다드)은 스타터·프로로, 모르는 값은 무료 체험으로", () => {
    expect(parsePlan("lite")).toBe("starter");
    expect(parsePlan("standard")).toBe("pro");
    expect(parsePlan("pro")).toBe("pro");
    expect(parsePlan("ultra")).toBe("ultra");
    expect(parsePlan("premium")).toBe("free");
    expect(parsePlan(undefined)).toBe("free");
    expect(parsePlan("toString")).toBe("free");
  });

  it("통계에서 세는 저장 값에 예전 이름이 같이 들어간다", () => {
    expect(storedPlanIds("starter").sort()).toEqual(["lite", "starter"]);
    expect(storedPlanIds("pro").sort()).toEqual(["pro", "standard"]);
    expect(storedPlanIds("ultra")).toEqual(["ultra"]);
  });
});

describe("화면 문구", () => {
  it("잠금 표시는 요금제 표에서 만든다", () => {
    expect(perkLabel("cards")).toBe("유료 전용");
    expect(perkLabel("research")).toBe("프로·울트라 전용");
    expect(perkLockedMessage("cards")).toBe("카드뉴스는 유료 전용이에요.");
    expect(perkLockedMessage("blog")).toBe("블로그 글은 프로·울트라 전용이에요.");
    expect(perkLabel("blogPhotos")).toBe("유료 전용");
    expect(perkLockedMessage("blogPhotos")).toBe("블로그 사진은 유료 전용이에요.");
  });
});

describe("연간 결제", () => {
  it("월 환산은 15% 할인에서 100원 아래를 버린 값 (스타터 13,500 · 프로 42,400), 1년 = 월 환산 × 12", () => {
    expect(annualMonthlyPrice(planCard("starter"))).toBe(13500);
    expect(annualMonthlyPrice(planCard("pro"))).toBe(42400);
    expect(annualPrice(planCard("starter"))).toBe(162000);
    expect(annualMonthlyPrice(planCard("free"))).toBeNull();
    expect(annualMonthlyPrice(planCard("ultra"))).toBeNull();
    expect(ANNUAL_LABEL).toBe("연간 결제 15% 할인");
  });

  it("다시 그리는 비용까지 넣어 크레딧을 가장 비싼 곳에 다 써도 연간 마진 63% 이상 (2026-11-20 사용자 결정 \"15% 그대로\")", () => {
    for (const p of PLAN_CARDS) {
      const m = annualMonthlyPrice(p);
      if (!m) continue;
      expect(m).toBeLessThan(p.price as number);
      expect(worstMargin(m, p.credits)).toBeGreaterThanOrEqual(0.63);
    }
  });
});

/** 안내문 2장 (2026-11-20 상황별 원가, 사용자 "원가도 같이 정해") */
describe("안내문 홍보물 (2장)", () => {
  it("크레딧당 원가가 4장보다 비싸지 않다 (마진 규칙을 깨지 않게)", () => {
    expect(CREDIT_COST.fullNotice).toBe(350);
    expect(ACTION_COST_WON.fullNotice / CREDIT_COST.fullNotice).toBeLessThanOrEqual(ACTION_COST_WON.full / CREDIT_COST.full);
  });
  it("크레딧 쓰는 곳 표에 있다", () => {
    expect(CREDIT_USES.some((u) => u.credits === CREDIT_COST.fullNotice)).toBe(true);
  });
});

/** 사진 편집기 (2026-11-20 P-030) */
describe("사진 편집기 크레딧", () => {
  it("배경 지우기 50 · 선명하게 50 · 스튜디오 사진 200 (원가 ÷ 1.45 를 50 단위로 올림)", () => {
    expect([CREDIT_COST.photoCut, CREDIT_COST.photoSharp, CREDIT_COST.photoStudio]).toEqual([50, 50, 200]);
    for (const a of ["photoCut", "photoSharp", "photoStudio"] as const) expect(Math.ceil(ACTION_COST_WON[a] / 1.45 / 50) * 50, a).toBeLessThanOrEqual(CREDIT_COST[a]);
  });
  it("크레딧 쓰는 곳 표에 셋 다", () => {
    for (const a of ["photoCut", "photoSharp", "photoStudio"] as const) expect(CREDIT_USES.some((u) => u.credits === CREDIT_COST[a] && u.label.includes("사진")), a).toBe(true);
  });
});

/** 가격표 (2026-11-24 사용자 결정 "최종안 요금제표로 가자" → 같은 날 요금제·확장 전략: 건당 기본·고급·이벤트 세트 + 월 구독 라이트·스탠다드) */
describe("가격표 (건당 + 월 구독)", () => {
  it("기본 6,900 (첫 1건 4,900) · 고급 11,900 · 이벤트 세트 17,900 · 구독 라이트 12,900 · 스탠다드 22,900", () => {
    expect(PRICE_ITEMS.map((p) => [p.id, p.name, p.price])).toEqual([
      ["basic", "기본", 6900],
      ["plus", "고급", 11900],
      ["premium", "이벤트 세트", 17900],
    ]);
    expect(FIRST_PRICE).toBe(4900);
    expect(SUB_PLANS.map((p) => [p.id, p.price])).toEqual([
      ["lite", 12900],
      ["standard", 22900],
    ]);
    expect(SUB_EXTRAS.map((x) => x.price)).toEqual([1900, 2900]);
    expect(SUB_ITEM_DISCOUNT).toBe(0.3);
  });
  it("주는 것을 다 써도 마진 68% 이상, 원가는 가격의 30% 이하 (그림 한 장 = 렌더 × 평균 시도)", () => {
    for (const p of [...PRICE_ITEMS, ...SUB_PLANS]) {
      expect(1 - itemCostWon(p) / net(p.price), p.id).toBeGreaterThanOrEqual(0.68);
      expect(itemCostWon(p) / p.price, p.id).toBeLessThanOrEqual(0.3);
    }
    for (const x of SUB_EXTRAS) expect(1 - x.costWon / net(x.price), x.label).toBeGreaterThanOrEqual(0.68);
  });
  it("스탠다드는 라이트 + 건당 고급보다 싸다 (전략 문서: 12,900 + 11,900 = 24,800 > 22,900)", () => {
    const [lite, standard] = SUB_PLANS;
    expect(standard.price).toBeLessThan(lite.price + PRICE_ITEMS[1].price);
  });
  it("선결제: 6개월 10% (주력) · 연간 20%", () => {
    expect(SUB_TERMS.map((t) => [t.months, t.discount, Boolean(t.main)])).toEqual([
      [6, 0.1, true],
      [12, 0.2, false],
    ]);
    expect(subMonthly(12900, 0.1)).toBe(11610);
    expect(subMonthly(22900, 0.2)).toBe(18320);
  });
  it("첫 1건 4,900원도 기본 원가를 넘는다 (마진 60% 이상)", () => {
    expect(1 - itemCostWon(PRICE_ITEMS[0]) / net(FIRST_PRICE)).toBeGreaterThanOrEqual(0.6);
  });
  it("첫 화면 '한 개 ○원부터'는 기본 가격", () => {
    expect(lowestPaidPrice()).toBe(6900);
  });
});
