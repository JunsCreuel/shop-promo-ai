import { describe, expect, it } from "vitest";
import { splitSlotsInHalf } from "@/lib/ai/pipeline/landing";
import { toShopData } from "@/lib/ai/shopData";
import { exampleShop } from "@/lib/ai/testing/fixtures";
import type { CopySlotConfig, P2Params } from "@/lib/ai/types";
import { makeCheckContext, NEEDS_CHECK } from "../copy";
import {
  evaluateLandingRound,
  evaluateSlotRound,
  landingRepairReasons,
  MISSING_INFO_FALLBACK,
  mergeLandingOutcomes,
  slotsToRegenerate,
} from "./landing";

const ctx = makeCheckContext(toShopData(exampleShop()));
const slot = (slotId: string, count = 1, extra: Partial<CopySlotConfig> = {}): CopySlotConfig => ({
  slotId,
  label: slotId,
  guide: "",
  maxChars: 30,
  count,
  group: "",
  offerAllowed: false,
  ...extra,
});

describe("evaluateLandingRound (P1 서버 검사)", () => {
  const headline = slot("hero.headline", 3, { maxChars: 18 });
  const t1 = slot("benefit1.title", 1, { group: "benefit1", maxChars: 12 });
  const d1 = slot("benefit1.desc", 1, { group: "benefit1", maxChars: 45 });

  it("요청하지 않은 칸은 버리고, 넘치는 후보는 자르고, 같은 칸 중복은 지운다", () => {
    const round = evaluateLandingRound(
      {
        slots: [
          { slotId: "hero.headline", candidates: ["조용한 관리실", "조용한 관리실!", "편안한 시간", "차분한 공간", "쉬어 가는 곳"] },
          { slotId: "unknown.slot", candidates: ["x"] },
        ],
        missingInfo: [],
      },
      [headline],
      ctx,
    );
    expect(round.outcomes.get("hero.headline")!.passed).toEqual(["조용한 관리실", "편안한 시간", "차분한 공간"]);
    expect(round.outcomes.has("unknown.slot")).toBe(false);
    expect(round.warnings.some((w) => w.path === "unknown.slot")).toBe(true);
  });

  it("group 짝: 한쪽이 탈락하면 그 순번은 짝 모두에서 버리고 함께 다시 만든다", () => {
    const round = evaluateLandingRound(
      {
        slots: [
          { slotId: "benefit1.title", candidates: ["원장 직접 관리"] },
          { slotId: "benefit1.desc", candidates: ["20년 경력 원장이 직접 관리해요"] },
        ],
        missingInfo: [],
      },
      [t1, d1],
      ctx,
    );
    expect(round.outcomes.get("benefit1.title")!.passed).toEqual([]);
    expect(round.outcomes.get("benefit1.title")!.rejected[0].reason).toContain("짝");
    const regen = slotsToRegenerate(round.outcomes);
    expect(regen.map((r) => [r.slot.slotId, r.count])).toEqual([
      ["benefit1.title", 1],
      ["benefit1.desc", 1],
    ]);
    const reasons = landingRepairReasons(regen, round.outcomes);
    expect(reasons).toContainEqual(expect.objectContaining({ path: "slots[1].candidates[0]", rejected: "20년 경력 원장이 직접 관리해요" }));
  });

  it("group 짝 가운데 한쪽만 (확인 필요)면 짝 전체를 (확인 필요)로 보고, missingInfo 가 없으면 서버가 더한다", () => {
    const round = evaluateLandingRound(
      {
        slots: [
          { slotId: "benefit1.title", candidates: [NEEDS_CHECK] },
          { slotId: "benefit1.desc", candidates: ["편안하게 쉬어 가실 수 있어요."] },
        ],
        missingInfo: [],
      },
      [t1, d1],
      ctx,
    );
    expect(round.outcomes.get("benefit1.desc")).toMatchObject({ needsCheck: true, passed: [NEEDS_CHECK] });
    expect(round.missingInfo).toEqual([
      { slotId: "benefit1.title", needed: MISSING_INFO_FALLBACK },
      { slotId: "benefit1.desc", needed: MISSING_INFO_FALLBACK },
    ]);
    expect(slotsToRegenerate(round.outcomes)).toEqual([]);
  });

  it("문장 중간의 (확인 필요)는 탈락, 빠진 칸은 다시 만들 칸", () => {
    const round = evaluateLandingRound(
      { slots: [{ slotId: "hero.headline", candidates: ["주차는 (확인 필요)", "편안한 시간", "차분한 공간"] }], missingInfo: [] },
      [headline, slot("closing.line", 2)],
      ctx,
    );
    expect(round.outcomes.get("hero.headline")!.passed).toEqual(["편안한 시간", "차분한 공간"]);
    expect(round.outcomes.get("closing.line")!.missing).toBe(true);
    expect(slotsToRegenerate(round.outcomes).map((r) => [r.slot.slotId, r.count])).toEqual([
      ["hero.headline", 1],
      ["closing.line", 2],
    ]);
  });

  it("예약 경로가 다른 버튼 글은 지운다 (네이버 예약 가게의 카톡 상담하기)", () => {
    const cta = slot("hero.ctaLabel", 3, { maxChars: 10 });
    const round = evaluateLandingRound({ slots: [{ slotId: "hero.ctaLabel", candidates: ["네이버 예약하기", "카톡 상담하기", "예약하기"] }], missingInfo: [] }, [cta], ctx);
    expect(round.outcomes.get("hero.ctaLabel")!.passed).toEqual(["네이버 예약하기", "예약하기"]);
  });

  it("offerAllowed 가 true 인 이벤트 칸만 혜택 단어를 쓸 수 있다", () => {
    const ev = slot("event.e1.intro", 1, { offerAllowed: true, maxChars: 40 });
    const closing = slot("closing.line", 1);
    const round = evaluateLandingRound(
      {
        slots: [
          { slotId: "event.e1.intro", candidates: ["첫 방문 손님께 드리는 혜택이에요"] },
          { slotId: "closing.line", candidates: ["이벤트도 확인해 보세요"] },
        ],
        missingInfo: [],
      },
      [ev, closing],
      ctx,
    );
    expect(round.outcomes.get("event.e1.intro")!.passed).toHaveLength(1);
    expect(round.outcomes.get("closing.line")!.passed).toHaveLength(0);
  });
});

describe("mergeLandingOutcomes", () => {
  it("다시 만든 후보를 더하고, 이미 있는 문구와 같으면 버린다", () => {
    const headline = slot("hero.headline", 3);
    const base = evaluateLandingRound({ slots: [{ slotId: "hero.headline", candidates: ["편안한 시간", "가성비 관리", "차분한 공간"] }], missingInfo: [] }, [headline], ctx).outcomes;
    const regen = slot("hero.headline", 1);
    const next = evaluateLandingRound({ slots: [{ slotId: "hero.headline", candidates: ["편안한 시간"] }], missingInfo: [] }, [regen], ctx).outcomes;
    expect(mergeLandingOutcomes(base, next).get("hero.headline")!.passed).toEqual(["편안한 시간", "차분한 공간"]);
    const next2 = evaluateLandingRound({ slots: [{ slotId: "hero.headline", candidates: ["쉬어 가는 곳"] }], missingInfo: [] }, [regen], ctx).outcomes;
    const merged = mergeLandingOutcomes(base, next2).get("hero.headline")!;
    expect(merged.passed).toEqual(["편안한 시간", "차분한 공간", "쉬어 가는 곳"]);
    expect(merged.slot.count).toBe(3);
  });
});

describe("evaluateSlotRound (P2)", () => {
  const params: P2Params = { surface: "landing", bannerType: "", size: "", season: "", slot: slot("location.guide", 1, { maxChars: 40 }), count: 3 };

  it("지금 문구와 같은 후보는 지운다", () => {
    const round = evaluateSlotRound({ candidates: ["성수역 근처에 있어요", "서울숲 근처에 있어요", "성수동에 있어요"], notApplied: "", missingInfo: [] }, params, ctx, "성수역 근처에 있어요.");
    expect(round.passed).toEqual(["서울숲 근처에 있어요", "성수동에 있어요"]);
  });

  it("랜딩: (확인 필요) 하나 + missingInfo 면 개수 위반으로 보지 않는다. missingInfo 가 없으면 탈락", () => {
    expect(evaluateSlotRound({ candidates: [NEEDS_CHECK], notApplied: "", missingInfo: ["역을 입력해 주세요"] }, params, ctx, "").needsCheckOnly).toBe(true);
    expect(evaluateSlotRound({ candidates: [NEEDS_CHECK], notApplied: "", missingInfo: [] }, params, ctx, "").passed).toEqual([]);
  });

  it("배너: (확인 필요)는 지운다", () => {
    const banner: P2Params = { ...params, surface: "banner", bannerType: "event", size: "square", slot: slot("title", 3, { maxChars: 12, offerAllowed: true }) };
    expect(evaluateSlotRound({ candidates: [NEEDS_CHECK, "첫 방문 이벤트"], notApplied: "", missingInfo: ["x"] }, banner, ctx, "").passed).toEqual(["첫 방문 이벤트"]);
  });
});

describe("splitSlotsInHalf (max_tokens 때 반으로)", () => {
  it("같은 group 은 같은 쪽에", () => {
    const slots = [slot("a"), slot("b1.t", 1, { group: "b1" }), slot("b1.d", 1, { group: "b1" }), slot("c"), slot("d")];
    const [x, y] = splitSlotsInHalf(slots);
    expect([...x, ...y].map((s) => s.slotId).sort()).toEqual(slots.map((s) => s.slotId).sort());
    const side = (id: string) => (x.some((s) => s.slotId === id) ? "x" : "y");
    expect(side("b1.t")).toBe(side("b1.d"));
    expect(x.length).toBeGreaterThan(0);
    expect(y.length).toBeGreaterThan(0);
  });
});
