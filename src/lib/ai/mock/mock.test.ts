import { describe, expect, it } from "vitest";
import { bannerSlotsFor } from "@/lib/banner/spec";
import { makeCheckContext } from "@/lib/checks/copy";
import { evaluateBannerRound, evaluateConditionsRound } from "@/lib/checks/tasks/banner";
import { evaluateEventIdeas } from "@/lib/checks/tasks/events";
import { evaluateInstagram } from "@/lib/checks/tasks/instagram";
import { bannerDeficit } from "@/lib/checks/tasks/banner";
import { evaluateLandingRound, evaluateSlotRound, slotDeficit } from "@/lib/checks/tasks/landing";
import { evaluatePlaceIntro, evaluatePlaceNews } from "@/lib/checks/tasks/place";
import { evaluateMonthlyPlan } from "@/lib/checks/tasks/plan";
import { evaluateMonthlyReport } from "@/lib/checks/tasks/report";
import { evaluateReviewReply } from "@/lib/checks/tasks/review";
import { buildLandingSlots, getLandingTemplate, toCopySlotConfig } from "@/lib/templates/slots";
import type { PromptId } from "@/lib/types";
import { calendarFor, calendarWeeks } from "../calendar";
import type { UsageRecorder } from "../runtime/types";
import { toShopData } from "../shopData";
import { emptyShop, exampleShop } from "../testing/fixtures";
import type { P1Output, P1Params, P2Output, P2Params, P3Output, P3Params, P3_1Output, P4Output, P4Params, P5IntroOutput, P5NewsOutput, P6Output, P7Output, P7Params, P8Output, P8Params, P10Output } from "../types";
import { runMockPrompt, type MockInjectKind } from "./index";

/**
 * mock 결과가 (1) 스키마에 맞고 (2) 서버 검사를 그대로 통과하는지 확인한다.
 * mock 이 검사를 못 넘으면 개발 중에 자동 재생성이 끝없이 돌기 때문이다.
 */

const recorder: UsageRecorder = { recordUsage: () => {}, recordError: () => {} };
const meta = { triggeredBy: "owner" as const, repairRound: 0, retryOfLocal: null };

async function mock<T>(promptId: PromptId, shop: ReturnType<typeof exampleShop>, vars: Record<string, unknown>, inject: MockInjectKind | null = null): Promise<T> {
  const data = toShopData(shop);
  const result = await runMockPrompt(
    { promptId, vars: { shop_data: data, ...vars }, checkCtx: makeCheckContext(data), inject, sizes: { system: 100, data: 100, rest: 100 } },
    { meta, recorder },
  );
  if (!result.ok) throw new Error(`mock 실패: ${result.reason}`);
  return result.data as T;
}

const today = "2026-10-16";

describe.each([
  ["정보가 충분한 가게", exampleShop()],
  ["정보가 거의 없는 가게", emptyShop()],
])("mock — %s", (_, shop) => {
  const data = toShopData(shop);
  const ctx = makeCheckContext(data);

  it("P1: 모든 칸이 검사를 통과하고 모자란 칸이 없다 (근거 없으면 확인 필요)", async () => {
    const slots = buildLandingSlots(getLandingTemplate("basic"), shop, today).map(toCopySlotConfig);
    const params: P1Params = { templateId: "basic", slots };
    const out = await mock<P1Output>("P1", shop, { params, locked_copy: null, repair_reasons: [] });
    const round = evaluateLandingRound(out, slots, ctx);
    for (const o of round.outcomes.values()) expect(slotDeficit(o), o.slot.slotId).toBe(0);
    if (shop.name === "") expect([...round.outcomes.values()].some((o) => o.needsCheck)).toBe(true);
  });

  it("P2: 랜딩·배너 칸", async () => {
    const slot = buildLandingSlots(getLandingTemplate("basic"), shop, today).map(toCopySlotConfig)[0];
    const params: P2Params = { surface: "landing", bannerType: "", size: "", season: "", slot, count: 3 };
    const out = await mock<P2Output>("P2", shop, { params, current_text: "편안한 시간", owner_request: "더 짧게", target_event: null, notice_input: null });
    expect(evaluateSlotRound(out, params, ctx, "편안한 시간").passed).toHaveLength(3);
    const banner: P2Params = { surface: "banner", bannerType: "menuBoard", size: "square", season: "가을", slot: bannerSlotsFor("menuBoard", "square")[0], count: 3 };
    const out2 = await mock<P2Output>("P2", shop, { params: banner, current_text: "", owner_request: "", target_event: null, notice_input: null });
    expect(evaluateSlotRound(out2, banner, ctx, "").passed).toHaveLength(3);
  });

  it("P3: 세 크기가 같은 순번으로 모두 통과", async () => {
    const params: P3Params = {
      bannerType: "notice",
      today,
      season: "가을",
      sizes: (["square", "portrait", "story"] as const).map((size) => ({ size, slots: bannerSlotsFor("notice", size, { includeOptional: true }) })),
    };
    const out = await mock<P3Output>("P3", shop, { params, target_event: null, notice_input: { kind: "휴무", text: "월요일 휴무" } });
    const round = evaluateBannerRound(out, params, ctx);
    for (const o of round.outcomes.values()) expect(bannerDeficit(o), o.slotId).toBe(0);
  });

  it("P4: 주제마다 검사 통과", async () => {
    for (const topic of ["seasonalTip", "spaceIntro", "notice"] as const) {
      const params: P4Params = { topic, today, season: "가을", hashtagCount: 5, emojiPolicy: "light" };
      const out = await mock<P4Output>("P4", shop, { params, topic_detail: topic === "notice" ? { kind: "휴무", text: "월요일 휴무" } : null, recent_hooks: [], owner_request: "" });
      const e = evaluateInstagram(out, params, ctx);
      expect(e.repairs, topic).toEqual([]);
    }
  });

  it("P5: 소개글·소식", async () => {
    const intro = { mode: "intro" as const, maxChars: 600, keywordCount: 5 };
    const a = await mock<P5IntroOutput>("P5.intro", shop, { params: intro, topic_detail: null, owner_request: "" });
    const ea = evaluatePlaceIntro(a, intro, ctx);
    if (shop.name) expect(ea.repairs).toEqual([]);
    const news = { mode: "news" as const, newsTopic: "notice" as const, titleMaxChars: 30, bodyMaxChars: 400 };
    const b = await mock<P5NewsOutput>("P5.news", shop, { params: news, topic_detail: { kind: "휴무", text: "월요일 휴무" }, owner_request: "" });
    expect(evaluatePlaceNews(b, news, ctx).repairs).toEqual([]);
  });

  it("P6: 이벤트 안 3개", async () => {
    const calendar = calendarFor(today, "2026-11");
    const out = await mock<P6Output>("P6", shop, { params: { today, yearMonth: "2026-11", season: "가을", calendar }, past_events: [], owner_request: "" });
    const e = evaluateEventIdeas(out, makeCheckContext(data, { extraAllowedNumberTerms: calendar.map((c) => c.name) }));
    expect(e.repairs).toEqual([]);
    expect(e.draft.ideas).toHaveLength(3);
  });

  it("P7: 계획 (plan·suggest)", async () => {
    for (const mode of ["plan", "suggest"] as const) {
      const params: P7Params = {
        mode,
        year: 2026,
        month: 11,
        calendarWeeks: calendarWeeks("2026-11"),
        quota: mode === "plan" ? { instagramPosts: 8, banners: 2, placeNews: 4 } : { instagramPosts: 4, banners: 0, placeNews: 0 },
      };
      const visitNotes =
        mode === "plan"
          ? { atmosphere: "", signature: "", ownerConcerns: "평일 낮이 빔", monthSchedule: "마지막 주 월요일 휴무", photosTaken: [], placeCheck: "대표 사진 교체", instagramCheck: "", other: "" }
          : null;
      const out = await mock<P7Output>("P7", shop, { params, visit_notes: visitNotes, last_month_notes: "", repair_reasons: [] });
      const e = evaluateMonthlyPlan(out, params, { data, visitNotes, lastMonthNotes: "" });
      expect(e.repairs, mode).toEqual([]);
    }
  });

  it("P8: 리포트 숫자가 입력과 맞는다", async () => {
    const params: P8Params = { yearMonth: "2026-10", managerName: "김하늘", ownerTitle: "박지은 원장님" };
    const doneSummary = { counts: { instagramPosts: 8, banners: 2, placeNews: 4, landingUpdates: 0 }, items: [] };
    const out = await mock<P8Output>("P8", shop, { params, done_summary: doneSummary, manager_notes: "", owner_numbers: "", next_month_plan: null });
    const e = evaluateMonthlyReport(out, params, { doneSummary, managerNotes: "", ownerNumbers: "" });
    expect(e.repairs).toEqual([]);
    expect(out.numbersUsed).toEqual(["8개", "4개", "2개"]);
  });

  it("P10: 답글 2개", async () => {
    const out = await mock<P10Output>("P10", shop, { params: { count: 2, maxChars: 150 }, review_text: "친절하고 좋았어요", owner_request: "" });
    expect(evaluateReviewReply(out, { count: 2, maxChars: 150 }, ctx).repairs).toEqual([]);
  });
});

describe("mock 위반 넣기 (AI_MOCK_INJECT)", () => {
  const shop = exampleShop();
  const data = toShopData(shop);
  const ctx = makeCheckContext(data);
  const slots = buildLandingSlots(getLandingTemplate("basic"), shop, today).map(toCopySlotConfig);
  const vars = { params: { templateId: "basic", slots }, locked_copy: null, repair_reasons: [] };

  it.each(["number", "bannedClaim", "placeholder", "priceLevel", "contact", "avoidWord", "unconditionalOffer", "length", "needsCheck", "format", "bookingRoute"] as const)(
    "%s: 첫 칸의 첫 후보가 그 검사에 걸린다",
    async (kind) => {
      const out = await mock<P1Output>("P1", shop, vars, kind);
      const round = evaluateLandingRound(out, slots, ctx);
      const first = round.outcomes.get(slots[0].slotId)!;
      expect(first.rejected.length).toBeGreaterThan(0);
      expect(slotDeficit(first)).toBe(1);
    },
  );

  it("refusal·max_tokens·invalid_json·api_error 는 호출 실패로", async () => {
    for (const [kind, reason] of [
      ["refusal", "refusal"],
      ["max_tokens", "max_tokens"],
      ["invalid_json", "invalid_json"],
      ["schema_mismatch", "schema_mismatch"],
      ["api_error", "api_error"],
    ] as const) {
      const result = await runMockPrompt(
        { promptId: "P1", vars: { shop_data: data, ...vars }, checkCtx: ctx, inject: kind, sizes: { system: 1, data: 1, rest: 1 } },
        { meta, recorder },
      );
      expect(result).toMatchObject({ ok: false, reason });
    }
  });

  it("P3-1 number: 숫자를 바꿔 숫자 대조에 걸린다", async () => {
    const target = { ...data.events[0], conditions: "첫 방문 고객님 1인 1회 한정, 다른 이벤트와는 중복으로 적용되지 않습니다. 예약 필수" };
    const params = { sizes: [{ size: "story" as const, maxChars: 40 }] };
    const ok = await mock<P3_1Output>("P3-1", shop, { params, target_event: target, repair_reasons: [] });
    expect(evaluateConditionsRound(ok, params, target.conditions, ctx).versions.size).toBe(1);
    const bad = await mock<P3_1Output>("P3-1", shop, { params, target_event: target, repair_reasons: [] }, "number");
    expect(evaluateConditionsRound(bad, params, target.conditions, ctx).rejected[0].reason).toContain("숫자");
  });
});
