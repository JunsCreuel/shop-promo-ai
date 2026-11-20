import { describe, expect, it } from "vitest";
import { ACTION_COST_WON, ANNUAL_LABEL, CREDIT_COST, CREDIT_USES, PLAN_CARDS, annualMonthlyPrice, annualPrice, SINGLE_PURCHASES, bundleCredits, cardsCost, lowestPaidPrice, parsePlan, perkLabel, perkLockedMessage, planCard, storedPlanIds, type CreditAction } from "./plans";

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
      const edits = Number(/(?:수정|다시 그리기|다른 디자인 받기) (\d+)번/.exec(s.lines.join(" "))?.[1] ?? 0);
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

  it("크레딧을 가장 비싼 곳에 다 써도 마진 하한 이상 (요금제 68% · 추가 크레딧·건당 70%)", () => {
    // 프로는 지금 3D 엔진의 새 디자인 원가(약 335원) 기준 약 68%, 콜라주 엔진(약 290원)이면 약 72%
    for (const p of paid) if (p.price) expect(worstMargin(p.price, p.credits)).toBeGreaterThanOrEqual(0.68);
    for (const p of paid) if (p.topUp) expect(worstMargin(p.topUp, 1000)).toBeGreaterThanOrEqual(0.7);
    for (const s of SINGLE_PURCHASES) expect(worstMargin(s.price, s.credits)).toBeGreaterThanOrEqual(0.7);
  });

  it("울트라는 가격을 적지 않는다 (별도 문의), 첫 화면 '월 ○원부터'는 가장 싼 유료 요금제", () => {
    expect(planCard("ultra").price).toBeNull();
    expect(lowestPaidPrice()).toBe(planCard("starter").price);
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
  });
});

describe("연간 결제", () => {
  it("월 환산은 15% 할인에서 100원 아래를 버린 값 (스타터 10,900 · 프로 33,100), 1년 = 월 환산 × 12", () => {
    expect(annualMonthlyPrice(planCard("starter"))).toBe(10900);
    expect(annualMonthlyPrice(planCard("pro"))).toBe(33100);
    expect(annualPrice(planCard("starter"))).toBe(130800);
    expect(annualMonthlyPrice(planCard("free"))).toBeNull();
    expect(annualMonthlyPrice(planCard("ultra"))).toBeNull();
    expect(ANNUAL_LABEL).toBe("연간 결제 15% 할인");
  });

  it("결제를 열 때(콜라주 엔진) 크레딧을 가장 비싼 곳에 다 써도 마진 67% 이상", () => {
    // 콜라주 엔진에서는 새 디자인 = 분석 70 + 전체 렌더 210 + 글자 읽기 8, 수정 = 다시 그리기 약 220원 (CLAUDE.md "콜라주만 남김")
    const collage: Partial<Record<CreditAction, number>> = { analyze: 70 + 210 + 8, edit: 220, fullTrial: 0 };
    const collagePerCredit = Math.max(...(Object.keys(CREDIT_COST) as CreditAction[]).map((a) => (collage[a] !== undefined ? (collage[a] as number) / CREDIT_COST[a] : perCredit(a))));
    for (const p of PLAN_CARDS) {
      const m = annualMonthlyPrice(p);
      if (!m) continue;
      expect(m).toBeLessThan(p.price as number);
      expect(1 - (p.credits * collagePerCredit) / net(m)).toBeGreaterThanOrEqual(0.67);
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
