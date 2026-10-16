import { describe, expect, it } from "vitest";
import { gateFor, minimumPlanFor, planAllows } from "./gating";

describe("planAllows (src/config/plans.ts 기능 표 그대로)", () => {
  it("라이트: 플레이스 글만, 인스타·이벤트 제안·리뷰 답글·이번 달 추천은 없음", () => {
    expect(planAllows("lite", "P5", "owner")).toBe(true);
    expect(planAllows("lite", "P4", "owner")).toBe(false);
    expect(planAllows("lite", "P6", "owner")).toBe(false);
    expect(planAllows("lite", "P10", "owner")).toBe(false);
    expect(planAllows("lite", "P7", "owner", "suggest")).toBe(false);
  });
  it("스탠다드: 모두 원장님이, P7 은 주제 추천만", () => {
    for (const f of ["P4", "P5", "P6", "P10"] as const) expect(planAllows("standard", f, "owner")).toBe(true);
    expect(planAllows("standard", "P7", "owner", "suggest")).toBe(true);
    expect(planAllows("standard", "P7", "owner", "plan")).toBe(false);
    expect(planAllows("standard", "P4", "manager")).toBe(false);
  });
  it("프리미엄: 매니저도 대신 쓸 수 있다", () => {
    expect(planAllows("premium", "P4", "manager")).toBe(true);
    expect(planAllows("premium", "P7", "manager", "suggest")).toBe(true);
  });
});

describe("minimumPlanFor", () => {
  it("인스타그램은 스탠다드부터, 플레이스는 라이트부터", () => {
    expect(minimumPlanFor("P4")).toBe("standard");
    expect(minimumPlanFor("P5")).toBe("lite");
    expect(minimumPlanFor("P7", "suggest")).toBe("standard");
  });
});

describe("gateFor", () => {
  const base = { plan: "standard" as const, feature: "P4" as const, actor: "owner" as const, subscriptionUsable: true, hasShopName: true };
  it("다 갖추면 ready", () => {
    expect(gateFor(base)).toEqual({ kind: "ready" });
  });
  it("가게 이름이 없으면 가게 정보부터", () => {
    expect(gateFor({ ...base, hasShopName: false })).toEqual({ kind: "needsShopInfo" });
  });
  it("요금제에 없으면 잠김 + 필요한 요금제 이름", () => {
    expect(gateFor({ ...base, plan: "lite" })).toEqual({ kind: "locked", minPlanName: "스탠다드" });
  });
  it("결제 전이면 결제 안내", () => {
    expect(gateFor({ ...base, subscriptionUsable: false })).toEqual({ kind: "needsPayment" });
  });
});
