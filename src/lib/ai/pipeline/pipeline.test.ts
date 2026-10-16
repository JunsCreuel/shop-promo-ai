import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NewAiUsageInput } from "@/lib/types";

/**
 * 실행·자동 재생성·aiUsage 기록을 mock 모드로 확인한다 (Firestore 는 가짜).
 */

vi.mock("@/lib/db", () => ({ recordAiUsage: vi.fn() }));
const db = await import("@/lib/db");
const { AiRun } = await import("../runtime/run");
const { runLanding, runSlot } = await import("./landing");
const { runReviewReply } = await import("./content");
const { runQualityCheck } = await import("./check");
const { makeCheckContext } = await import("@/lib/checks/copy");
const { toShopData, toShopDataFull } = await import("../shopData");
const { exampleShop } = await import("../testing/fixtures");
const { buildLandingSlots, getLandingTemplate, toCopySlotConfig } = await import("@/lib/templates/slots");

const shop = exampleShop();
const shopData = toShopData(shop);
const checkCtx = makeCheckContext(shopData);
const slots = buildLandingSlots(getLandingTemplate("basic"), shop, "2026-10-16").map(toCopySlotConfig);

let saved: NewAiUsageInput[] = [];
beforeEach(() => {
  saved = [];
  vi.mocked(db.recordAiUsage).mockImplementation(async (input) => {
    saved.push(input);
    return `u${saved.length}`;
  });
});

const newRun = (over: Partial<ConstructorParameters<typeof AiRun>[0]> = {}) =>
  new AiRun({ shopId: "s1", plan: "lite", triggeredBy: "owner", mode: "mock", dailyUsed: 0, ...over });

describe("P1 자동 재생성", () => {
  it("위반 칸이 하나면 P2(system)로 고치고, 버튼 한 번에 횟수는 한 번만", async () => {
    const run = newRun({ mockInject: "number" });
    const result = await runLanding(run, { shopData, checkCtx, templateId: "basic", slots, ownerLocked: [] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const headline = result.data.slots.find((s) => s.slotId === "hero.headline")!;
    expect(headline.candidates).toHaveLength(3);
    expect(headline.candidates.join(" ")).not.toMatch(/\d/);
    expect(run.entries.map((e) => [e.promptId, e.triggeredBy, e.repairRound, e.retryOfLocal])).toEqual([
      ["P1", "owner", 0, null],
      ["P2", "system", 1, 0],
    ]);
    const ids = await run.flush({ generationSaved: true, countedLocal: run.firstContributing(["P1", "P2"]) });
    expect(ids).toEqual(["u1", "u2"]);
    expect(saved.map((s) => [s.promptId, s.countedToQuota, s.saved, s.retryOf, s.model])).toEqual([
      ["P1", true, true, null, "mock"],
      ["P2", false, true, "u1", "mock"],
    ]);
    expect(saved[0]).toMatchObject({ shopId: "s1", plan: "lite", promptVersion: "P0.v1+P1.v1", schemaVersion: "P1.s1", effort: "medium", costUsd: 0 });
  });

  it("max_tokens: 스트리밍 64000 으로 다시, 그래도 잘리면 반으로 나눠 두 번. 횟수는 누른 사람 몫으로 1번", async () => {
    const run = newRun({ mockInject: "max_tokens_twice" });
    const result = await runLanding(run, { shopData, checkCtx, templateId: "basic", slots, ownerLocked: [] });
    expect(result.ok).toBe(true);
    expect(run.entries.map((e) => [e.stopReason, e.maxTokens, e.streamed, e.triggeredBy])).toEqual([
      ["max_tokens", 16000, false, "owner"],
      ["max_tokens", 64000, true, "system"],
      ["end_turn", 64000, true, "system"],
      ["end_turn", 64000, true, "system"],
    ]);
    await run.flush({ generationSaved: true, countedLocal: run.firstContributing(["P1"]) });
    expect(saved.filter((s) => s.countedToQuota)).toHaveLength(1);
    expect(saved.find((s) => s.countedToQuota)?.triggeredBy).toBe("owner");
    expect(saved.map((s) => s.retryOf)).toEqual([null, "u1", "u1", "u1"]);
  });

  it("하루 한도에 닿았으면 자동 재생성하지 않고 통과한 후보만", async () => {
    const run = newRun({ mockInject: "number", dailyUsed: 20 });
    const result = await runLanding(run, { shopData, checkCtx, templateId: "basic", slots, ownerLocked: [] });
    expect(result.ok && result.data.slots.find((s) => s.slotId === "hero.headline")!.candidates).toHaveLength(2);
    expect(run.entries).toHaveLength(1);
  });

  it("refusal 은 다시 시도하지 않고, 저장도 횟수 차감도 하지 않는다", async () => {
    const run = newRun({ mockInject: "refusal" });
    const result = await runLanding(run, { shopData, checkCtx, templateId: "basic", slots, ownerLocked: [] });
    expect(result).toMatchObject({ ok: false, reason: "refusal", status: 502 });
    await run.flush({ generationSaved: false, countedLocal: null });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ stopReason: "refusal", stopDetailsCategory: "cyber", saved: false, countedToQuota: false });
  });

  it("API 오류도 aiUsage 에 남긴다 (토큰 0, errorType)", async () => {
    const run = newRun({ mockInject: "api_error" });
    expect(await runLanding(run, { shopData, checkCtx, templateId: "basic", slots, ownerLocked: [] })).toMatchObject({ reason: "api_error" });
    await run.flush({ generationSaved: false, countedLocal: null });
    expect(saved[0]).toMatchObject({ inputTokens: 0, outputTokens: 0, errorType: "server", httpStatus: 500, servedModel: null });
  });
});

describe("P2·P10 재생성", () => {
  it("P2: 탈락한 만큼만 다시 만든다", async () => {
    const run = newRun({ mockInject: "bannedClaim" });
    const result = await runSlot(run, {
      shopData,
      checkCtx,
      params: { surface: "landing", bannerType: "", size: "", season: "", slot: slots[0], count: 3 },
      currentText: "",
      nearby: [],
      targetEvent: null,
      noticeInput: null,
      ownerRequest: "",
    });
    expect(result.ok && result.data.candidates).toHaveLength(3);
    expect(run.entries.map((e) => e.repairRound)).toEqual([0, 1]);
  });

  it("P10: 전체를 repair_reasons 와 함께 다시 만든다", async () => {
    const run = newRun({ mockInject: "number" });
    const result = await runReviewReply(run, { shopData, checkCtx, params: { count: 2, maxChars: 150 }, reviewText: "좋았어요", ownerRequest: "" });
    expect(result.ok && result.data.candidates).toHaveLength(2);
    expect(run.entries.map((e) => [e.promptId, e.triggeredBy])).toEqual([
      ["P10", "owner"],
      ["P10", "system"],
    ]);
  });
});

describe("P9 공개 전 검사", () => {
  const copy = [{ path: "hero.headline", text: "조용히 쉬어 가는 관리실", source: "ai" as const }];
  const params = { surface: "landing" as const, copyPaths: ["hero.headline"] };

  it("실패하면 1회 다시 시도한다. P9 는 하루 한도에 넣지 않는다", async () => {
    const run = newRun({ mockInject: "api_error", dailyUsed: 20 });
    const result = await runQualityCheck(run, { shopDataFull: toShopDataFull(shop), checkCtx, params, copy, serverFindings: [] });
    expect(result).toMatchObject({ status: "checked", issues: [] });
    expect(run.entries.map((e) => [e.errorType, e.triggeredBy])).toEqual([
      ["server", "owner"],
      [null, "system"],
    ]);
    expect(run.uncountedSoFar()).toBe(0);
  });

  it("지어낸 issue(quote 가 글에 없음)는 버린다", async () => {
    const run = newRun({ mockInject: "p9block" });
    const result = await runQualityCheck(run, { shopDataFull: toShopDataFull(shop), checkCtx, params, copy, serverFindings: [] });
    expect(result).toMatchObject({ status: "checked", dropped: 1 });
    if (result.status === "checked") expect(result.issues).toEqual([expect.objectContaining({ path: "hero.headline", quote: "조용히 " })]);
  });
});
