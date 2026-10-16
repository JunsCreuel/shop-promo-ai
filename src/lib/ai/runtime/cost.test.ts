import { describe, expect, it } from "vitest";
import { computeCostUsd, PRICE_TABLE_VERSION, usedFallback } from "./cost";

describe("computeCostUsd — 문서의 원가 식", () => {
  it("입력 4·출력 20·캐시 쓰기 ×1.25·캐시 읽기 ×0.05 (claude-opus-5-5)", () => {
    const cost = computeCostUsd(
      { input_tokens: 1_000_000, output_tokens: 1_000_000, cache_creation_input_tokens: 1_000_000, cache_read_input_tokens: 1_000_000 },
      "claude-opus-5-5",
    );
    // 4 + 4×1.25 + 4×0.05 + 20 = 29.2
    expect(cost).toBeCloseTo(29.2, 8);
  });

  it("1시간 TTL 쓰기는 ×2", () => {
    expect(computeCostUsd({ input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 1_000_000 }, "claude-opus-5-5", "1h")).toBeCloseTo(8, 8);
    // 응답에 5분·1시간 나눔이 있으면 그대로 쓴다
    expect(
      computeCostUsd(
        {
          input_tokens: 0,
          output_tokens: 0,
          cache_creation_input_tokens: 2_000_000,
          cache_creation: { ephemeral_5m_input_tokens: 1_000_000, ephemeral_1h_input_tokens: 1_000_000 },
        },
        "claude-opus-5-5",
      ),
    ).toBeCloseTo(5 + 8, 8);
  });

  it("작은 호출 예시", () => {
    // 1200 입력, 3000 캐시 읽기, 800 출력 → (1200×4 + 3000×0.2 + 800×20)/1e6
    expect(computeCostUsd({ input_tokens: 1200, output_tokens: 800, cache_read_input_tokens: 3000, cache_creation_input_tokens: 0 }, "claude-opus-5-5")).toBeCloseTo(
      (1200 * 4 + 3000 * 0.2 + 800 * 20) / 1e6,
      10,
    );
  });

  it("fallback 이 쓰인 호출은 iterations 마다 그 모델 가격으로 더한다", () => {
    const usage = {
      input_tokens: 2000,
      output_tokens: 600,
      iterations: [
        { type: "message", model: "claude-opus-5-5", input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
        { type: "fallback_message", model: "claude-opus-5", input_tokens: 1000, output_tokens: 500, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      ],
    };
    expect(usedFallback(usage)).toBe(true);
    expect(computeCostUsd(usage, "claude-opus-5-5")).toBeCloseTo((1000 * 4 + 100 * 20 + 1000 * 5 + 500 * 25) / 1e6, 10);
  });

  it("mock 모델은 0 원", () => {
    expect(computeCostUsd({ input_tokens: 5000, output_tokens: 5000 }, "mock")).toBe(0);
  });

  it("가격표 버전이 있다", () => {
    expect(PRICE_TABLE_VERSION).toMatch(/^anthropic-/);
  });
});
