import { describe, expect, it } from "vitest";
import type { P7Output } from "@/lib/ai/types";
import { shopSchema, type Shop } from "@/lib/types";
import { isRealDate, monthOptions, prevYearMonth, relativeDay, shortDate } from "./dates";
import { attentionReasons, DEFAULT_SHOP_FILTERS, filterShopRows } from "./filters";
import { planFromGeneration, reportFromGeneration, toMonthlyView } from "./monthlyHelpers";
import { applyPlanEdits, planToEdits } from "./planEdits";
import { buildShopRow, latestVisitByShop, summarizeUsage } from "./rows";
import { memoBodySchema, monthlyNotesSchema, visitCreateSchema, visitUpdateSchema } from "./schemas";
import { cleanLine, cleanText } from "./text";
import type { AdminShopRow } from "./types";
import { assignTodoIds, unknownPhotoIds, visitDateProblem } from "./visitHelpers";

const NOW = "2026-10-16T00:00:00.000Z";

function makeShop(over: Partial<Shop> = {}): Shop {
  return shopSchema.parse({ id: "s1", ownerUid: "u1", name: "가게", createdAt: NOW, updatedAt: NOW, ...over });
}

const plan: P7Output = {
  monthGoal: { goal: "목표", reason: "이유" },
  setupTasks: ["대표 사진 교체"],
  weeks: [
    {
      weekIndex: 1,
      theme: "주제",
      instagramPosts: [
        {
          suggestedDate: "2026-10-02",
          topic: "notice",
          format: "feed",
          doer: "manager",
          detail: "설명",
          menuId: "",
          eventId: "",
          noticeText: "마지막 주 월요일 휴무",
          photoId: "p1",
          photoNeeded: "",
        },
      ],
      banners: [{ bannerType: "event", reason: "이유", detail: "설명", neededBy: "2026-10-04", eventId: "e1", noticeText: "" }],
      placeNews: [{ suggestedDate: "2026-10-05", topic: "event", detail: "설명", eventId: "e1", noticeText: "" }],
    },
  ],
  ownerAsks: ["사진"],
  checkMetrics: ["예약 수"],
  nextVisitChecks: ["확인"],
};

describe("글 정리 (text.ts)", () => {
  it("제어 문자·방향 바꾸기 문자를 지우고 줄바꿈은 남긴다", () => {
    expect(cleanText("  안녕\u0007하세요‮\r\n둘째 줄\t끝  ")).toBe("안녕하세요\n둘째 줄 끝");
    expect(cleanText("a\n\n\n\nb")).toBe("a\n\nb");
    expect(cleanLine("첫 줄\n둘째 줄")).toBe("첫 줄 둘째 줄");
  });

  it("정리한 뒤 글자 수를 잰다", () => {
    expect(memoBodySchema.parse({ managerMemo: " 메모\u0000 " }).managerMemo).toBe("메모");
    expect(memoBodySchema.safeParse({ managerMemo: "가".repeat(2001) }).success).toBe(false);
  });
});

describe("날짜 (dates.ts)", () => {
  it("달력에 없는 날은 거절", () => {
    expect(isRealDate("2026-02-28")).toBe(true);
    expect(isRealDate("2026-02-30")).toBe(false);
    expect(isRealDate("2026-2-3")).toBe(false);
  });
  it("달 고르기: 지난 두 달, 이번 달, 다음 달 (해 넘김 포함)", () => {
    expect(monthOptions("2027-01")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(prevYearMonth("2026-10")).toBe("2026-09");
  });
  it("짧은 날짜와 남은 날", () => {
    expect(shortDate("2026-11-15", "2026-10-16")).toBe("11월 15일");
    expect(shortDate("2027-01-02", "2026-10-16")).toBe("2027년 1월 2일");
    expect(relativeDay("2026-10-19", "2026-10-16")).toBe("3일 뒤");
    expect(relativeDay("2026-10-14", "2026-10-16")).toBe("2일 지남");
  });
});

describe("요청 검사 (schemas.ts)", () => {
  const notes = { atmosphere: "", signature: "", ownerConcerns: "", monthSchedule: "", photosTaken: [], placeCheck: "", instagramCheck: "", other: "" };

  it("방문 기록: 본문의 shopId·managerUid 는 버린다", () => {
    const parsed = visitCreateSchema.parse({
      date: "2026-10-16",
      notes: "메모",
      visitNotes: notes,
      todo: [{ text: "할 일", done: false }],
      nextVisitAt: null,
      shopId: "other",
      managerUid: "evil",
    });
    expect(parsed).not.toHaveProperty("shopId");
    expect(parsed).not.toHaveProperty("managerUid");
  });

  it("방문 기록: 사진 id 에 경로 문자가 있으면 거절", () => {
    const bad = { date: "2026-10-16", notes: "", visitNotes: { ...notes, photosTaken: [{ id: "../x", note: "" }] }, todo: [], nextVisitAt: null };
    expect(visitCreateSchema.safeParse(bad).success).toBe(false);
  });

  it("고치기는 바꿀 칸만 받고, 빈 요청은 거절 (기본값으로 덮어쓰지 않음)", () => {
    expect(visitUpdateSchema.parse({ todo: [] })).toEqual({ todo: [] });
    expect(visitUpdateSchema.safeParse({}).success).toBe(false);
    expect(monthlyNotesSchema.parse({ lastMonthNotes: "메모" })).toEqual({ lastMonthNotes: "메모" });
  });
});

describe("방문 도우미 (visitHelpers.ts)", () => {
  it("할 일 id: 없거나 겹치면 새로 만든다", () => {
    const todo = assignTodoIds([
      { id: "t1", text: "a", done: false },
      { id: "t1", text: "b", done: true },
      { text: "c", done: false },
    ]);
    expect(todo[0].id).toBe("t1");
    expect(new Set(todo.map((t) => t.id)).size).toBe(3);
  });
  it("가게에 없는 사진 id 를 찾는다", () => {
    const shop = makeShop({ photos: [{ id: "p1", kind: "interior", role: "hero", note: "", storagePath: "x", url: "x", order: 0 }] });
    expect(unknownPhotoIds([{ id: "p1" }, { id: "zz" }], shop)).toEqual(["zz"]);
  });
  it("다음 방문일이 방문일보다 앞이면 안내", () => {
    expect(visitDateProblem("2026-10-16", "2026-10-01")).not.toBeNull();
    expect(visitDateProblem("2026-10-16", null)).toBeNull();
  });
});

describe("계획 고치기 (planEdits.ts)", () => {
  it("글만 바꾸고 날짜·주제·연결 id 는 저장된 계획 그대로", () => {
    const edits = planToEdits(plan);
    edits.monthGoal.goal = "새 목표";
    edits.weeks[0].instagramPosts[0].detail = "새 설명";
    edits.ownerAsks = ["새 부탁", "하나 더"];
    const result = applyPlanEdits(plan, edits);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.plan.monthGoal.goal).toBe("새 목표");
    expect(result.plan.weeks[0].instagramPosts[0]).toMatchObject({
      detail: "새 설명",
      suggestedDate: "2026-10-02",
      topic: "notice",
      noticeText: "마지막 주 월요일 휴무",
      photoId: "p1",
    });
    expect(result.plan.ownerAsks).toEqual(["새 부탁", "하나 더"]);
  });

  it("주차·항목 수가 다르면 거절", () => {
    const edits = planToEdits(plan);
    edits.weeks[0].instagramPosts = [];
    expect(applyPlanEdits(plan, edits).ok).toBe(false);
    expect(applyPlanEdits(plan, { ...planToEdits(plan), weeks: [] }).ok).toBe(false);
  });
});

describe("월간 생성 기록 확인 (monthlyHelpers.ts)", () => {
  const p7Gen = { promptId: "P7" as const, params: { mode: "plan", year: 2026, month: 10 }, output: plan };

  it("이 달의 매니저 계획(plan 모드)만 받는다", () => {
    expect(planFromGeneration(p7Gen, "2026-10").ok).toBe(true);
    expect(planFromGeneration(p7Gen, "2026-11").ok).toBe(false);
    expect(planFromGeneration({ ...p7Gen, params: { mode: "suggest", year: 2026, month: 10 } }, "2026-10").ok).toBe(false);
    expect(planFromGeneration({ ...p7Gen, promptId: "P8" }, "2026-10").ok).toBe(false);
    expect(planFromGeneration({ ...p7Gen, output: { monthGoal: "x" } }, "2026-10").ok).toBe(false);
  });

  it("리포트: P8 이고 같은 달이어야 한다", () => {
    const output = { kakaoMessage: "안녕하세요", nextMonthSuggestions: [], numbersUsed: [] };
    expect(reportFromGeneration({ promptId: "P8", params: { yearMonth: "2026-10" }, output }, "2026-10").ok).toBe(true);
    expect(reportFromGeneration({ promptId: "P8", params: { yearMonth: "2026-09" }, output }, "2026-10").ok).toBe(false);
    expect(reportFromGeneration({ promptId: "P7", params: { yearMonth: "2026-10" }, output }, "2026-10").ok).toBe(false);
  });

  it("문서가 없으면 빈 화면 값", () => {
    expect(toMonthlyView("2026-10", null)).toMatchObject({ plan: null, planStatus: "none", report: null, reportStatus: "none" });
  });
});

describe("가게 목록 (rows.ts, filters.ts)", () => {
  const usage = (over: Record<string, unknown>) => ({
    promptId: "P1" as const,
    triggeredBy: "owner" as const,
    countedToQuota: true,
    costUsd: 0.01,
    errorType: null,
    createdAt: NOW,
    ...over,
  });

  it("이번 달 사용 요약: 원장님·매니저 횟수, 원가, P9 실패, 다 쓴 기능", () => {
    const shop = makeShop({ plan: "lite" });
    const list = [
      usage({}),
      usage({}),
      usage({}), // 라이트 P1 임시 한도 3 → 다 씀
      usage({ promptId: "P9", countedToQuota: false, errorType: "http_500", costUsd: 0 }),
      usage({ triggeredBy: "system", countedToQuota: false }),
    ];
    const s = summarizeUsage(shop, list, "2026-10");
    expect(s).toMatchObject({ ownerCounted: 3, managerCounted: 0, p9Failures: 1, totalCalls: 5 });
    expect(s.costUsd).toBeCloseTo(0.04);
    expect(s.exhaustedFeatures).toBe(1);
  });

  it("목록 한 줄에는 메모·결제 값이 들어가지 않는다", () => {
    const shop = makeShop({ managerMemo: "매니저 메모", ownerMemo: "원장님 메모" });
    const row = buildShopRow({ shop, subscription: null, owner: null, latestVisit: null, usage: null, landing: null });
    expect(JSON.stringify(row)).not.toContain("메모");
    expect(row.subscriptionStatus).toBeNull();
  });

  it("가게별 가장 최근 방문", () => {
    const map = latestVisitByShop([
      { shopId: "a", date: "2026-10-01", nextVisitAt: "2026-11-01", createdAt: "2026-10-01T01:00:00.000Z" },
      { shopId: "a", date: "2026-10-10", nextVisitAt: "2026-11-10", createdAt: "2026-10-10T01:00:00.000Z" },
      { shopId: "b", date: "2026-10-10", nextVisitAt: null, createdAt: "2026-10-10T01:00:00.000Z" },
      { shopId: "b", date: "2026-10-10", nextVisitAt: "2026-11-20", createdAt: "2026-10-10T05:00:00.000Z" },
    ]);
    expect(map.get("a")).toEqual({ date: "2026-10-10", nextVisitAt: "2026-11-10" });
    expect(map.get("b")).toEqual({ date: "2026-10-10", nextVisitAt: "2026-11-20" });
  });

  const baseRow: AdminShopRow = {
    id: "a",
    name: "가나 관리실",
    slug: "gana",
    status: "published",
    plan: "premium",
    subscriptionStatus: "active",
    ownerName: "박지은",
    ownerEmail: "a@example.com",
    lastVisitDate: null,
    nextVisitAt: null,
    usage: null,
    landingP9: "pass",
    createdAt: NOW,
  };
  const rows: AdminShopRow[] = [
    baseRow,
    { ...baseRow, id: "b", name: "다라 피부", plan: "lite", subscriptionStatus: null, status: "draft", nextVisitAt: "2026-10-20" },
    { ...baseRow, id: "c", name: "마바 에스테틱", subscriptionStatus: "past_due", landingP9: "block" },
  ];

  it("찾기·거르기", () => {
    const today = "2026-10-16";
    const ids = (f: Partial<typeof DEFAULT_SHOP_FILTERS>) => filterShopRows(rows, { ...DEFAULT_SHOP_FILTERS, ...f }, today).map((r) => r.id);
    expect(ids({ q: "다라" })).toEqual(["b"]);
    expect(ids({ q: "A@EXAMPLE" }).length).toBe(3);
    expect(ids({ plan: "lite" })).toEqual(["b"]);
    expect(ids({ subscription: "none" })).toEqual(["b"]);
    expect(ids({ published: "draft" })).toEqual(["b"]);
    expect(ids({ visit: "due" })).toEqual(["b"]);
    expect(ids({ attentionOnly: true })).toEqual(["c"]);
    expect(attentionReasons(rows[2])).toEqual(["결제 확인 필요", "공개 전 검사 막힘"]);
  });
});
