import { describe, expect, it } from "vitest";
import { calendarWeeks } from "@/lib/ai/calendar";
import { toShopData } from "@/lib/ai/shopData";
import { exampleShop } from "@/lib/ai/testing/fixtures";
import type { P7InstagramPost, P7Output, P7Params, P8Output, P9Output } from "@/lib/ai/types";
import { evaluateMonthlyPlan } from "./plan";
import { numberIsSupported, evaluateMonthlyReport } from "./report";
import { serverFindingToIssue, validateP9Issues, verdictOf } from "./quality";

const data = toShopData(exampleShop());
const weeks = calendarWeeks("2026-11");
const params: P7Params = { mode: "plan", year: 2026, month: 11, calendarWeeks: weeks, quota: { instagramPosts: 2, banners: 1, placeNews: 1 } };
const visitNotes = {
  atmosphere: "",
  signature: "",
  ownerConcerns: "평일 낮이 빔",
  monthSchedule: "11월 30일 휴무",
  photosTaken: [{ id: "v1", note: "창가" }],
  placeCheck: "",
  instagramCheck: "",
  other: "",
};
const post = (over: Partial<P7InstagramPost> = {}): P7InstagramPost => ({
  suggestedDate: weeks[1].startDate,
  topic: "menuSpotlight",
  format: "feed",
  doer: "manager",
  detail: "대표 관리를 소개한다.",
  menuId: "m1",
  eventId: "",
  noticeText: "",
  photoId: "v1",
  photoNeeded: "",
  ...over,
});
const plan = (over: Partial<P7Output> = {}): P7Output => ({
  monthGoal: { goal: "평일 낮 손님에게 대표 관리를 알린다", reason: "방문 메모의 고민" },
  setupTasks: [],
  weeks: weeks.map((w) => ({ weekIndex: w.weekIndex, theme: "대표 관리", instagramPosts: [], banners: [], placeNews: [] })),
  ownerAsks: [],
  checkMetrics: ["평일 낮 예약 건수", "첫 방문 손님 수"],
  nextVisitChecks: ["a", "b", "c"],
  ...over,
});

describe("P7 월간 계획 검사", () => {
  it("주 번호·날짜 범위·id·공지 원문·입력에 없는 숫자", () => {
    const out = plan();
    out.weeks[1].instagramPosts = [
      post(),
      post({ suggestedDate: "2026-12-01" }), // 그 주 밖
    ];
    const inWeek2 = { suggestedDate: weeks[2].startDate };
    out.weeks[2].instagramPosts = [post({ ...inWeek2, topic: "notice", menuId: "", noticeText: "11월 30일 휴무" }), post({ ...inWeek2, topic: "eventPromo", eventId: "nope" })];
    out.weeks[3].theme = "예약 5배 늘리기";
    const e = evaluateMonthlyPlan(out, params, { data, visitNotes, lastMonthNotes: "" });
    const paths = e.repairs.map((r) => r.path);
    expect(paths).toContain("weeks[1].instagramPosts[1].suggestedDate");
    expect(paths).toContain("weeks[2].instagramPosts[1].eventId");
    expect(paths).toContain("weeks[3].theme");
    // 공지 원문(숫자 포함)은 그대로 옮겨도 된다
    expect(e.draft.weeks[2].instagramPosts.map((p) => p.topic)).toEqual(["notice"]);
  });

  it("없는 menuId·photoId 는 비우고, quota 를 넘으면 다시", () => {
    const out = plan();
    out.weeks[1].instagramPosts = [post({ menuId: "zz", photoId: "zz" }), post(), post()];
    const e = evaluateMonthlyPlan(out, params, { data, visitNotes, lastMonthNotes: "" });
    expect(e.draft.weeks[1].instagramPosts[0]).toMatchObject({ menuId: "", photoId: "" });
    expect(e.repairs.some((r) => r.path === "instagramPosts")).toBe(true);
  });

  it("주 구성이 다르면 저장하지 않는다", () => {
    const e = evaluateMonthlyPlan(plan({ weeks: [] }), params, { data, visitNotes, lastMonthNotes: "" });
    expect(e.fatal).toBe(true);
  });

  it("suggest 모드: 배너·소식·setupTasks·checkMetrics·nextVisitChecks 는 비우고 format feed, doer owner", () => {
    const out = plan({ setupTasks: ["x"] });
    out.weeks[1].instagramPosts = [post({ doer: "manager", format: "reels" })];
    out.weeks[1].banners = [{ bannerType: "menuBoard", reason: "", detail: "", neededBy: weeks[1].startDate, eventId: "", noticeText: "" }];
    const e = evaluateMonthlyPlan(out, { ...params, mode: "suggest" }, { data, visitNotes: null, lastMonthNotes: "" });
    expect(e.draft.setupTasks).toEqual([]);
    expect(e.draft.nextVisitChecks).toEqual([]);
    expect(e.draft.weeks[1].banners).toEqual([]);
    expect(e.draft.weeks[1].instagramPosts[0]).toMatchObject({ doer: "owner", format: "feed" });
  });
});

describe("P8 월간 리포트 검사", () => {
  const p8 = { yearMonth: "2026-10", managerName: "김하늘", ownerTitle: "원장님" };
  const inputs = { doneSummary: { counts: { instagramPosts: 8, banners: 2, placeNews: 4, landingUpdates: 0 }, items: [] }, managerNotes: "사진 3장 촬영", ownerNumbers: "신규 예약 12건" };
  const report = (kakao: string, numbersUsed: string[], over: Partial<P8Output> = {}): P8Output => ({
    kakaoMessage: kakao,
    nextMonthSuggestions: [
      { title: "사진 새로 찍기", why: "새 사진이 필요해요", ownerAction: "사진 보내기" },
      { title: "평일 낮 알리기", why: "고민", ownerAction: "" },
      { title: "소식 꾸준히", why: "꾸준히", ownerAction: "" },
    ],
    numbersUsed,
    ...over,
  });

  it("입력에 있는 숫자는 쓸 수 있다 (counts 는 같은 문장에 이름표가 있어야)", () => {
    const e = evaluateMonthlyReport(report("원장님, 안녕하세요.\n인스타그램 게시물 8개, 플레이스 소식 4개를 올렸어요.\n알려 주신 신규 예약 12건도 반가웠어요.\n사진 3장을 찍었어요.", ["8개", "4개", "12건", "3장"]), p8, inputs);
    expect(e.repairs).toEqual([]);
  });

  it("만든 숫자·이름표 없는 숫자·numbersUsed 불일치·제안의 숫자는 다시", () => {
    expect(numberIsSupported({ number: "8", unit: "개", index: 0 }, "8개를 올렸어요.", p8, inputs)).toBe(false);
    const e = evaluateMonthlyReport(
      report("게시물 8개와 예약 20% 증가를 이뤘어요.", ["8개"], {
        nextMonthSuggestions: [
          { title: "예약 30% 늘리기", why: "", ownerAction: "" },
          { title: "b", why: "", ownerAction: "" },
          { title: "c", why: "", ownerAction: "" },
        ],
      }),
      p8,
      inputs,
    );
    expect(e.fatal).toBe(true);
    expect(e.repairs.map((r) => r.rejected)).toEqual(expect.arrayContaining(["20%", "예약 30% 늘리기"]));
  });

  it("600자·마크다운·이모지·제안 3개", () => {
    expect(evaluateMonthlyReport(report("가".repeat(601), []), p8, inputs).fatal).toBe(true);
    expect(evaluateMonthlyReport(report("**요약**", []), p8, inputs).fatal).toBe(true);
    expect(evaluateMonthlyReport(report("안녕하세요", [], { nextMonthSuggestions: [] }), p8, inputs).fatal).toBe(true);
  });

  it("인과 단정은 경고만", () => {
    const e = evaluateMonthlyReport(report("저희 덕분에 손님이 늘었어요.", []), p8, inputs);
    expect(e.fatal).toBe(false);
    expect(e.warnings[0].reason).toContain("덕분에");
  });
});

describe("P9 결과 검증", () => {
  const copy = [
    { path: "hero.headline", text: "성수동 최고의 관리실", source: "ai" as const },
    { path: "faq1.answer", text: "네, 가능해요.", source: "owner" as const },
  ];
  const params = { surface: "landing" as const, copyPaths: copy.map((c) => c.path) };
  const out: P9Output = {
    verdict: "pass",
    issues: [
      { path: "hero.headline", issueType: "medicalClaim", severity: "block", quote: "최고의", reason: "최상급", suggestion: "성수동 조용한 관리실" },
      { path: "hero.headline", issueType: "unsupportedFact", severity: "warn", quote: "없는 말", reason: "지어낸 quote", suggestion: "" },
      { path: "없는.칸", issueType: "toneMismatch", severity: "warn", quote: "네", reason: "", suggestion: "" },
    ],
  };

  it("path 가 copyPaths 에 없거나 quote 가 text 에 없으면 버리고, verdict 는 다시 계산", () => {
    const v = validateP9Issues(out, params, copy);
    expect(v.issues).toHaveLength(1);
    expect(v.dropped).toBe(2);
    expect(verdictOf(v.issues)).toBe("block");
    expect(verdictOf([])).toBe("pass");
    expect(verdictOf([{ severity: "warn" }])).toBe("warn");
  });

  it("서버 검사 결과를 P9 issue 모양으로 (글자 수 같은 것은 null)", () => {
    expect(serverFindingToIssue({ path: "a", kind: "number", action: "remove", text: "20%", reason: "숫자" }, "a", "20% 할인")).toMatchObject({
      issueType: "numberExpression",
      severity: "block",
      quote: "20% 할인",
    });
    expect(serverFindingToIssue({ path: "a", kind: "length", action: "remove", text: "x", reason: "길어요" }, "a", "x")).toBeNull();
  });
});
