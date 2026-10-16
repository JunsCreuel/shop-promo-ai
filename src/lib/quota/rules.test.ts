import { describe, expect, it } from "vitest";
import { DAILY_UNCOUNTED_RETRY_CAP, OWNER_MONTHLY_QUOTAS } from "@/config/plans";
import { tallyCounted, tallyDailyUncounted } from "./count";
import { buildQuotaSummary, isQuotaFeature, lowestPlanFor, modeDeniedMessage, planDeniedMessage, remainingFor } from "./rules";

const usage = (promptId: string, triggeredBy: string, countedToQuota: boolean) =>
  ({ promptId, triggeredBy, countedToQuota }) as Parameters<typeof tallyCounted>[0][number];

describe("횟수 세기 (aiUsage)", () => {
  it("countedToQuota=true 만, 원장님·매니저 몫 따로, P5.intro·P5.news 는 P5 로", () => {
    const counts = tallyCounted(
      [
        usage("P1", "owner", true),
        usage("P1", "owner", true),
        usage("P1", "owner", false), // 실패·재생성은 세지 않음
        usage("P2", "system", false),
        usage("P5.intro", "owner", true),
        usage("P5.news", "owner", true),
        usage("P1", "manager", true),
        usage("P9", "owner", false),
      ],
      "2026-10",
    );
    expect(counts.owner).toEqual({ P1: 2, P5: 2 });
    expect(counts.manager).toEqual({ P1: 1 });
  });

  it("하루 한도: 횟수에 넣지 않은 실패·자동 재생성만, P9·P3-1 은 제외", () => {
    expect(
      tallyDailyUncounted([
        usage("P1", "owner", false),
        usage("P2", "system", false),
        usage("P9", "owner", false),
        usage("P3-1", "system", false),
        usage("P1", "owner", true),
      ]),
    ).toBe(2);
    expect(DAILY_UNCOUNTED_RETRY_CAP).toBe(20);
  });
});

describe("요금제 규칙 (src/config/plans.ts 를 그대로 씀)", () => {
  const counts = { yearMonth: "2026-10", owner: { P1: 2 }, manager: { P1: 1 } };

  it("남은 횟수 = 한도 - 쓴 수, 쓸 수 없는 기능은 한도 0", () => {
    expect(remainingFor("lite", "P1", "owner", counts)).toMatchObject({ limit: OWNER_MONTHLY_QUOTAS.lite.P1, used: 2, remaining: OWNER_MONTHLY_QUOTAS.lite.P1 - 2 });
    expect(remainingFor("lite", "P4", "owner", counts)).toMatchObject({ limit: 0, remaining: 0 });
    expect(remainingFor("lite", "P1", "manager", counts)).toMatchObject({ limit: 0, remaining: 0 });
    expect(remainingFor("premium", "P1", "manager", counts).used).toBe(1);
  });

  it("P3-1·P9 는 횟수를 세지 않는다", () => {
    expect(isQuotaFeature("P3-1")).toBe(false);
    expect(isQuotaFeature("P9")).toBe(false);
    expect(isQuotaFeature("P1")).toBe(true);
  });

  it("요약: 프리미엄만 매니저 몫이 있다", () => {
    const lite = buildQuotaSummary({ id: "s", plan: "lite" }, counts, 3);
    expect(lite.manager).toEqual([]);
    expect(lite.owner.find((i) => i.feature === "P4")).toMatchObject({ enabled: false, limit: 0 });
    expect(lite.dailyRetry).toEqual({ used: 3, cap: 20 });
    expect(lite.placeholder).toBe(true);
    const premium = buildQuotaSummary({ id: "s", plan: "premium" }, counts, 0);
    expect(premium.manager.find((i) => i.feature === "P8")).toMatchObject({ enabled: true });
    expect(premium.owner.find((i) => i.feature === "P8")).toMatchObject({ enabled: false });
  });

  it("안내 문구: 요금제 업그레이드, 매니저 대행, P7 방식", () => {
    expect(lowestPlanFor("P4")).toBe("standard");
    expect(planDeniedMessage("lite", "P4", "owner")).toBe("인스타그램 게시물은 스탠다드 요금제부터 쓸 수 있어요. 요금제를 바꾸면 바로 쓸 수 있어요.");
    expect(planDeniedMessage("lite", "P1", "manager")).toContain("프리미엄");
    expect(planDeniedMessage("premium", "P8", "owner")).toContain("담당 매니저");
    expect(modeDeniedMessage("standard", "P7", "owner", "plan")).toContain("올릴 거리 추천");
  });
});
