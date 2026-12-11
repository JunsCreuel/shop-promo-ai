import { describe, expect, it } from "vitest";
import {
  FIRST_PRICE,
  PHOTO_SET_WON,
  MIN_PLAN_MARGIN,
  planMargin,
  PRICE_ITEMS,
  SHOWN_PRICE_ITEMS,
  SUBS_SHOWN,
  SUB_EXTRAS,
  SUB_ITEM_DISCOUNT,
  SUB_PLANS,
  SUB_TERMS,
  subMonthly,
  itemCostWon,
  ACTION_COST_WON,
  ANNUAL_LABEL,
  CREDIT_COST,
  CREDIT_USES,
  PLAN_CARDS,
  annualMonthlyPrice,
  annualPrice,
  SINGLE_PURCHASES,
  bundleCredits,
  cardsCost,
  lowestPaidPrice,
  parsePlan,
  perkLabel,
  perkLockedMessage,
  planCard,
  storedPlanIds,
  type CreditAction,
} from "./plans";

/**
 * 요금제 표가 서로 맞는지 (2026-11-18 스타터·프로·울트라로 바꾸면서):
 * 한 달 크레딧 = 꾸러미 합, 건당 구매 크레딧 = 홍보물 1장 + 수정 횟수 (+ 인쇄용 고화질), 추가 크레딧은 요금제보다 크레딧 단가가 비쌈,
 * 크레딧을 크레딧당 원가가 가장 비싼 곳에 다 써도 마진이 하한 이상.
 */

/** 순매출 = 부가세 10% · 결제 수수료 3.3% 뺀 값 */
const net = (price: number) => (price / 1.1) * (1 - 0.033);
/** 크레딧 1개당 원가가 가장 비싼 작업 (새 디자인은 쿠폰으로 따라오는 첫 검수까지 원가에 넣음) */
const perCredit = (a: CreditAction) =>
  (a === "analyze"
    ? ACTION_COST_WON.analyze + ACTION_COST_WON.review
    : a === "cards"
      ? ACTION_COST_WON.cards + ACTION_COST_WON.image
      : ACTION_COST_WON[a]) / CREDIT_COST[a];
/** 무료 체험 2장(fullTrial)은 무료 체험에만 있어 유료 요금제 마진 계산에서 뺀다 (2026-11-19) */
const worstPerCredit = Math.max(
  ...(Object.keys(CREDIT_COST) as CreditAction[]).filter((a) => a !== "fullTrial").map(perCredit),
);
/**
 * 예전 크레딧 요금제(스타터·프로·건당 구매·추가 크레딧)용: 2026-11-24 부터 팔지 않고, 2026-11-25 사진 먼저(사진 2장 436원)는
 * 지금 가격표(PRICE_ITEMS · SUB_PLANS, 아래 65% 테스트)에만 넣었다 → 예전 요금제 검사는 사진 한 벌을 뺀 원가로 (결제를 열 때 PLAN_CARDS 정리)
 */
const legacyPerCredit = (a: CreditAction) =>
  a === "full" ? (ACTION_COST_WON.full - PHOTO_SET_WON) / CREDIT_COST.full : perCredit(a);
const legacyWorstPerCredit = Math.max(
  ...(Object.keys(CREDIT_COST) as CreditAction[])
    .filter((a) => a !== "fullTrial")
    .map(legacyPerCredit),
);
const worstMargin = (price: number, credits: number) =>
  1 - (credits * legacyWorstPerCredit) / net(price);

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
      const edits = Number(
        /(?:수정|다시 그리기|다른 디자인 받기|한 칸 다시 받기) (\d+)번/.exec(
          s.lines.join(" "),
        )?.[1] ?? 0,
      );
      const base = s.id === "single_cards" ? cardsCost(6) : CREDIT_COST.full;
      const upscale = s.id === "single_print" ? CREDIT_COST.upscale : 0;
      expect(s.credits).toBe(
        base + edits * (s.id === "single_cards" ? CREDIT_COST.edit : CREDIT_COST.redraw) + upscale,
      );
    }
  });

  it("추가 1,000크레딧은 그 요금제보다 크레딧 단가가 비싸다", () => {
    for (const p of paid) {
      if (!p.topUp || !p.price) continue;
      expect(p.topUp / 1000).toBeGreaterThan(p.price / p.credits);
    }
  });

  it("다시 그리는 비용까지 넣어 크레딧을 가장 비싼 곳에 다 써도 마진 하한 이상 (예전 크레딧 요금제 67% · 예전 건당 65%)", () => {
    // 2026-11-20 사용자 결정: 스타터 15,900 · 프로 49,900 (약 69%), 건당 5,900 · 8,900 (약 68 · 72%), 추가 1,000크레딧 둘 다 7,900 (약 70%)
    // 2026-11-24 실측 원가에 글자 읽기(그린 장마다 약 10원)를 넣으니 다시 받기만 쓰면 스타터 67.6% — 스타터·프로·건당 구매·추가 크레딧은
    // 같은 날부터 손님에게 팔지 않는다 (손님 가격 = PRICE_ITEMS · SUB_PLANS, 아래 "가격표" 테스트가 68% 를 지킴). 결제를 열 때 PLAN_CARDS 를 정리.
    // 그림 한 장 = 렌더 × 평균 시도 횟수가 원가에 들어 있다 (2026-12-10 GPT Image 2.5 Flare 로 렌더 93원 → 기준 2 에서 1.2 로)
    expect(worstPerCredit).toBeGreaterThan(1.2);
    for (const p of paid)
      if (p.price) expect(worstMargin(p.price, p.credits)).toBeGreaterThanOrEqual(0.67);
    for (const p of paid)
      if (p.topUp) expect(worstMargin(p.topUp, 1000)).toBeGreaterThanOrEqual(0.67);
    for (const s of SINGLE_PURCHASES)
      expect(worstMargin(s.price, s.credits)).toBeGreaterThanOrEqual(0.65); // 예전 건당 5,900 (66.0%), 지금 건당은 PRICE_ITEMS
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
    // 손님 화면 이름 = 카드뉴스 (2026-11-28 대표 "카드뉴스랑 같은 거야, 하나로" → 2026-12-01 대표 "카드뉴스가 더 맞아")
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

  // 2026-11-24 글자 읽기 원가를 넣어 63% → 61% (예전 크레딧 요금제, 손님에게 팔지 않음 — 위 테스트 설명)
  it('다시 그리는 비용까지 넣어 크레딧을 가장 비싼 곳에 다 써도 연간 마진 61% 이상 (2026-11-20 사용자 결정 "15% 그대로")', () => {
    for (const p of PLAN_CARDS) {
      const m = annualMonthlyPrice(p);
      if (!m) continue;
      expect(m).toBeLessThan(p.price as number);
      expect(worstMargin(m, p.credits)).toBeGreaterThanOrEqual(0.61);
    }
  });
});

/** 안내문 2장 (2026-11-20 상황별 원가, 사용자 "원가도 같이 정해") */
describe("안내문 홍보물 (2장)", () => {
  it("크레딧당 원가가 4장보다 비싸지 않다 (마진 규칙을 깨지 않게)", () => {
    expect(CREDIT_COST.fullNotice).toBe(350);
    expect(ACTION_COST_WON.fullNotice / CREDIT_COST.fullNotice).toBeLessThanOrEqual(
      ACTION_COST_WON.full / CREDIT_COST.full,
    );
  });
  it("크레딧 쓰는 곳 표에 있다", () => {
    expect(CREDIT_USES.some((u) => u.credits === CREDIT_COST.fullNotice)).toBe(true);
  });
});

/** 사진 편집기 (2026-11-20 P-030) */
describe("사진 편집기 크레딧", () => {
  it("배경 지우기 50 · 선명하게 50 · 스튜디오 사진 200 (원가 ÷ 1.45 를 50 단위로 올림)", () => {
    expect([CREDIT_COST.photoCut, CREDIT_COST.photoSharp, CREDIT_COST.photoStudio]).toEqual([
      50, 50, 200,
    ]);
    for (const a of ["photoCut", "photoSharp", "photoStudio"] as const)
      expect(Math.ceil(ACTION_COST_WON[a] / 1.45 / 50) * 50, a).toBeLessThanOrEqual(CREDIT_COST[a]);
  });
  it("크레딧 쓰는 곳 표에 셋 다", () => {
    for (const a of ["photoCut", "photoSharp", "photoStudio"] as const)
      expect(
        CREDIT_USES.some((u) => u.credits === CREDIT_COST[a] && u.label.includes("사진")),
        a,
      ).toBe(true);
  });
});

/** 가격표 (2026-11-24 사용자 결정 "최종안 요금제표로 가자" → 같은 날 요금제·확장 전략: 건당 기본·고급·이벤트 세트 + 월 구독 라이트·스탠다드) */
describe("가격표 (건당 + 월 구독)", () => {
  // 2026-11-25 사용자 "사진 먼저를 650크레딧 안에" → "가격 모두 올리기": 사진 2장(약 436원)이 새 홍보물마다 붙어 65%·54% 하한을 지키는 가격으로
  it("화면용 8,900 (첫 1건 6,500) · 인쇄용 12,900 · 이벤트 세트 20,900 · 구독 라이트 13,900 · 스탠다드 25,900", () => {
    expect(PRICE_ITEMS.map((p) => [p.id, p.name, p.price])).toEqual([
      ["basic", "화면용", 8900],
      ["plus", "인쇄용", 12900],
      ["premium", "이벤트 세트", 20900],
    ]);
    expect(FIRST_PRICE).toBe(6500);
    expect(SUB_PLANS.map((p) => [p.id, p.price])).toEqual([
      ["lite", 13900],
      ["standard", 25900],
    ]);
    expect(SUB_EXTRAS.map((x) => x.price)).toEqual([1900, 1900, 2900]);
    expect(SUB_ITEM_DISCOUNT).toBe(0.3);
  });
  it('주는 것을 다 써도 카드 수수료·서버·해외 결제 수수료까지 뺀 마진 65% 이상, 원가는 가격의 30% 이하 (2026-11-24 사용자 "65% 안")', () => {
    expect(MIN_PLAN_MARGIN).toBe(0.65);
    for (const p of [...PRICE_ITEMS, ...SUB_PLANS]) {
      expect(planMargin(p.price, itemCostWon(p)), p.id).toBeGreaterThanOrEqual(MIN_PLAN_MARGIN);
      expect(itemCostWon(p) / p.price, p.id).toBeLessThanOrEqual(0.3);
    }
    for (const x of SUB_EXTRAS)
      expect(planMargin(x.price, x.costWon), x.label).toBeGreaterThanOrEqual(MIN_PLAN_MARGIN);
  });
  it("마진 계산 = 부가세 뺀 매출에서 카드 수수료 3.4%(결제 금액 전체)·서버 2%·AI 원가(해외 결제 수수료 1.5% 포함)를 뺀 비율", () => {
    // 10,000원 결제, AI 원가 1,000원: 9,090.9 − 340 − 200 − 1,015 = 7,535.9 → 82.9%
    expect(planMargin(10000, 1000)).toBeCloseTo(7535.9 / 9090.9, 3);
  });
  it('선결제도 다 써도 6개월 60% · 연간 57% 이상 (연간 20% 는 사용자 결정 "연간은 20% 그대로")', () => {
    for (const p of SUB_PLANS) {
      expect(
        planMargin(subMonthly(p.price, 0.1), itemCostWon(p)),
        `${p.id} 6개월`,
      ).toBeGreaterThanOrEqual(0.6);
      expect(
        planMargin(subMonthly(p.price, 0.2), itemCostWon(p)),
        `${p.id} 연간`,
      ).toBeGreaterThanOrEqual(0.57);
    }
  });
  it("스탠다드는 라이트 + 건당 고급보다 싸다 (13,900 + 11,900 = 25,800 > 23,900)", () => {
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
  // 2026-11-24 카드 수수료·서버비까지 넣은 마진 54.8% (실측 다시 그리기 1.25번이면 약 60%). 첫 구매는 손님을 데려오는 값이라 그대로 둠
  it("첫 1건(6,500원)도 기본 원가를 넘는다 (모든 변동비를 뺀 마진 54% 이상)", () => {
    expect(planMargin(FIRST_PRICE, itemCostWon(PRICE_ITEMS[0]))).toBeGreaterThanOrEqual(0.54);
  });
  // 2026-11-25 사용자 "이벤트 세트랑 구독 숨기고": 첫 유료 출시는 화면용·인쇄용 둘만 보여 줌 (상품 정보·마진은 그대로)
  it("손님 화면에 보여 줄 상품은 화면용·인쇄용, 구독은 숨김", () => {
    expect(SHOWN_PRICE_ITEMS.map((p) => p.name)).toEqual(["화면용", "인쇄용"]);
    expect(SUBS_SHOWN).toBe(false);
  });
  it("첫 화면 '한 개 ○원부터'는 기본 가격", () => {
    expect(lowestPaidPrice()).toBe(8900);
  });
});
