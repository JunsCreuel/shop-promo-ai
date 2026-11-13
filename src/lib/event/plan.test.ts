import { beforeEach, describe, expect, it, vi } from "vitest";
import { EVENT_FIXTURES, FIXTURE_TODAY } from "./fixtures";
import { buildFacts, validateEventForm } from "./schema";

/** 세트 기획: 지시문이 채널 설정에서 만들어지는지, 떨어지면 이유를 붙여 한 번만 다시 만드는지 (Claude 는 가짜) */

const create = vi.fn();
vi.mock("@/lib/auto/analyze", () => ({ AUTO_MODEL: "claude-sonnet-5-5", getClient: () => ({ messages: { create } }) }));

const { buildRequest, generatePlan } = await import("./plan");

function input0() {
  const fx = EVENT_FIXTURES[0];
  const r = validateEventForm({ store: fx.store, event: fx.event }, FIXTURE_TODAY);
  if (!r.ok) throw new Error("fixture");
  return { country: "KR" as const, language: "ko" as const, industry: "beauty" as const, facts: buildFacts(r.store, r.event), input: r.event, phoneDigits: r.store.phone };
}

const good = {
  ig_feed: { caption: "수분 진정 관리 39,000원 (44%)\n12월 31일(금)까지 · 첫 방문 고객, 1인 1회\n네이버 예약\n다른 할인과 중복 불가", hashtags: ["#수분관리", "#피부관리", "#부산피부관리", "#부산수분관리", "#용호동피부관리"], careSteps: [] },
  ig_story: { headline: "첫 방문 39,000원", sub: ["12월 31일(금)까지"] },
  naver_booking: { productName: "수분 진정 관리", description: "수분 진정 관리 39,000원 · 12월 31일(금)까지 · 첫 방문 고객, 1인 1회 · 다른 할인과 중복 불가" },
  naver_place_news: { body: "수분 진정 관리 39,000원 · 12월 31일(금)까지 · 첫 방문 고객, 1인 1회 · 네이버 예약 · 다른 할인과 중복 불가" },
};
const reply = (obj: unknown) => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(obj) }], usage: { input_tokens: 3000, output_tokens: 1500 } });

beforeEach(() => create.mockReset());

describe("세트 기획", () => {
  it("지시문에 채널 설정의 글자 수·꼭 넣을 값과 표기 그대로의 facts 가 들어간다", () => {
    const text = buildRequest(input0());
    for (const s of ["[ig_feed]", "[naver_booking]", "[naver_place_news]", "[ig_story]", "최대 1000자", "최대 25자", "최대 300자", "최대 500자", "해시태그 정확히 5개", "지역: 부산 남구", "39,000원", "12월 31일(금)까지", "010-1234-5678", "할인율 44%"]) {
      expect(text, s).toContain(s);
    }
  });

  it("한 번에 통과하면 호출 1번", async () => {
    create.mockResolvedValueOnce(reply(good));
    const r = await generatePlan(input0());
    expect(r.ok).toBe(true);
    expect(create).toHaveBeenCalledTimes(1);
    expect(r.costUsd).toBeCloseTo(3000 * 2e-6 + 1500 * 10e-6, 6);
  });

  it("C. 검사에서 떨어지면 어디서 왜 떨어졌는지 붙여 한 번 더, 통과하면 성공", async () => {
    const bad = structuredClone(good);
    bad.naver_booking.description = "수분 진정 관리 35,000원";
    create.mockResolvedValueOnce(reply(bad)).mockResolvedValueOnce(reply(good));
    const r = await generatePlan(input0());
    expect(r.ok).toBe(true);
    expect(r.attempts).toHaveLength(2);
    const second = create.mock.calls[1][0].messages;
    expect(second).toHaveLength(3);
    expect(second[1].role).toBe("assistant");
    expect(second[2].content).toContain("[naver_booking.description]");
    expect(second[2].content).toContain("35000");
  });

  it("두 번 다 떨어지면 실패 (호출은 최대 2번)", async () => {
    create.mockResolvedValue(reply({ ig_feed: { caption: "x" } }));
    const r = await generatePlan(input0());
    expect(r.ok).toBe(false);
    expect(create).toHaveBeenCalledTimes(2);
    if (!r.ok) {
      expect(r.reason).toBe("failed");
      expect(r.failures[0].code).toBe("format");
    }
  });
});
