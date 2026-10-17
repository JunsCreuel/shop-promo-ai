import { describe, expect, it } from "vitest";
import { PLAN_IDS } from "@/lib/types";
import {
  DAILY_UNCOUNTED_RETRY_CAP,
  FEATURES,
  FEATURE_MATRIX,
  MANAGER_MONTHLY_QUOTAS,
  OWNER_MONTHLY_QUOTAS,
  PLANS,
  QUOTA_FEATURE_IDS,
  QUOTAS_ARE_PLACEHOLDERS,
  canManagerEditPlan,
  canUseFeature,
  modesFor,
} from "./plans";

describe("요금제 설정", () => {
  it("월 가격: 라이트 59,000 / 스탠다드 79,000 / 프리미엄 400,000", () => {
    expect(PLANS.lite.monthlyPrice).toBe(59000);
    expect(PLANS.standard.monthlyPrice).toBe(79000);
    expect(PLANS.premium.monthlyPrice).toBe(400000);
    for (const id of PLAN_IDS) expect(PLANS[id].setupFee).toBeNull();
  });

  it("생성 횟수는 임시값으로 표시되어 있다", () => {
    expect(QUOTAS_ARE_PLACEHOLDERS).toBe(true);
    expect(DAILY_UNCOUNTED_RETRY_CAP).toBe(20);
  });

  it("쓸 수 없는 기능의 한도는 0 이다 (기능 표와 한도가 어긋나지 않게)", () => {
    for (const plan of PLAN_IDS) {
      for (const feature of QUOTA_FEATURE_IDS) {
        if (!FEATURE_MATRIX[plan][feature].owner) expect(OWNER_MONTHLY_QUOTAS[plan][feature]).toBe(0);
        if (!FEATURE_MATRIX[plan][feature].manager) expect(MANAGER_MONTHLY_QUOTAS[plan][feature]).toBe(0);
      }
    }
  });

  it("문서 표 그대로: 라이트는 인스타·이벤트 제안·리뷰 답글 없음, 월간 리포트는 프리미엄 매니저만", () => {
    expect(canUseFeature("lite", "P4", "owner")).toBe(false);
    expect(canUseFeature("lite", "P6", "owner")).toBe(false);
    expect(canUseFeature("lite", "P10", "owner")).toBe(false);
    expect(canUseFeature("lite", "P5", "owner")).toBe(true);
    expect(canUseFeature("standard", "P8", "owner")).toBe(false);
    expect(canUseFeature("premium", "P8", "owner")).toBe(false);
    expect(canUseFeature("premium", "P8", "manager")).toBe(true);
    expect(FEATURE_MATRIX.standard.P7.modes).toEqual(["suggest"]);
    expect(FEATURE_MATRIX.lite.P4.proposal).toBe(true);
  });

  it("P7: 스탠다드 원장님은 주제 추천만, 프리미엄은 매니저 월간 계획 + 원장님 주제 추천(스탠다드 포함, 정하기)", () => {
    expect(modesFor("lite", "P7", "owner")).toEqual([]);
    expect(modesFor("standard", "P7", "owner")).toEqual(["suggest"]);
    expect(modesFor("premium", "P7", "owner")).toEqual(["suggest"]);
    expect(modesFor("premium", "P7", "manager")).toEqual(["plan", "suggest"]);
    expect(modesFor("premium", "P1", "owner")).toBeNull();
  });

  it("프리미엄 원장님은 스탠다드 원장님이 쓰는 기능을 모두 쓸 수 있다 (프리미엄 = 스탠다드 + …)", () => {
    for (const feature of Object.keys(FEATURE_MATRIX.standard) as (keyof typeof FEATURE_MATRIX.standard)[]) {
      if (canUseFeature("standard", feature, "owner")) expect(canUseFeature("premium", feature, "owner")).toBe(true);
    }
  });

  it("매니저 '대신 수정하기'는 프리미엄만 (mvp-spec 요금제 표)", () => {
    expect(canManagerEditPlan("lite")).toBe(false);
    expect(canManagerEditPlan("standard")).toBe(false);
    expect(canManagerEditPlan("premium")).toBe(true);
  });

  it("대신 수정이 안 되는 요금제는 매니저가 쓸 수 있는 AI 기능도 없다 (막다른 길 방지)", () => {
    for (const plan of PLAN_IDS) {
      if (canManagerEditPlan(plan)) continue;
      for (const access of Object.values(FEATURE_MATRIX[plan])) expect(access.manager).toBe(false);
    }
  });

  it("횟수 셈 단위는 문서 표 그대로 (P7·P8 은 월)", () => {
    expect(FEATURES.P7.unit).toBe("월");
    expect(FEATURES.P8.unit).toBe("월");
    expect(FEATURES.P3.unit).toBe("배너 1세트");
  });
});
