/**
 * AI 호출 원가 계산 (engine-prompts.md "aiUsage 기록 · 원가 계산").
 *
 * costUsd = (inputTokens × 입력가 + cacheCreation × 입력가 × 1.25 + cacheRead × 캐시 읽기 가격 + outputTokens × 출력가) ÷ 1,000,000
 * - 1시간 TTL 캐시 쓰기는 1.25 대신 2 를 쓴다 (응답의 cache_creation 에 5분·1시간 나눔이 있으면 그대로 쓴다)
 * - claude-opus-5-5 캐시 읽기 = 입력가 × 0.05 (문서 식 그대로)
 * - fallback 이 쓰인 호출은 usage.iterations 의 항목마다 그 모델 가격으로 따로 계산해 더한다
 * - 가격표가 바뀌면 PRICE_TABLE_VERSION 을 올린다
 *
 * 가격(백만 토큰당 USD)은 Anthropic 공개 가격표(2026-10 기준)다. 우리 서비스 요금이 아니다.
 * mock 모델은 가격이 없어서 0 원이다.
 */

export const PRICE_TABLE_VERSION = "anthropic-2026-10-v1";

export interface ModelPrice {
  input: number;
  output: number;
  /** 캐시 읽기 (백만 토큰당) */
  cacheRead: number;
}

const p = (input: number, output: number, cacheRead = input * 0.1): ModelPrice => ({ input, output, cacheRead });

export const MODEL_PRICES: Record<string, ModelPrice> = {
  // 기본 모델 (문서 식: 입력 4, 출력 20, 캐시 읽기 = 4 × 0.05)
  "claude-opus-5-5": p(4, 20, 4 * 0.05),
  // 거절(refusal) 때 서버가 다시 실행할 수 있는 모델들
  "claude-opus-5": p(5, 25),
  "claude-opus-4-8": p(5, 25),
  "claude-opus-4-7": p(5, 25),
  "claude-opus-4-6": p(5, 25),
  "claude-sonnet-5-5": p(2, 10, 0.2),
  "claude-sonnet-5": p(2, 10),
  "claude-sonnet-4-6": p(3, 15),
  "claude-haiku-5-5": p(0.1, 0.5),
  "claude-haiku-4-5": p(1, 5),
  "claude-fable-5-1": p(10, 50, 0.25),
  "claude-fable-5": p(10, 50),
};

/** 응답 usage 에서 원가 계산에 쓰는 부분 (SDK BetaUsage 와 같은 이름) */
export interface UsageLike {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_creation?: { ephemeral_5m_input_tokens?: number | null; ephemeral_1h_input_tokens?: number | null } | null;
  iterations?: Array<{
    type: string;
    model?: string | null;
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens?: number | null;
    cache_creation_input_tokens?: number | null;
    cache_creation?: { ephemeral_5m_input_tokens?: number | null; ephemeral_1h_input_tokens?: number | null } | null;
  }> | null;
}

/** 가격을 모르는 모델: 실제 모델이면 기본 모델 가격으로 보수적으로 잡고, mock 은 0 */
export function priceOf(model: string): ModelPrice {
  if (MODEL_PRICES[model]) return MODEL_PRICES[model];
  if (model === "mock" || !model.startsWith("claude-")) return { input: 0, output: 0, cacheRead: 0 };
  return MODEL_PRICES["claude-opus-5-5"];
}

function entryCost(
  entry: Pick<UsageLike, "input_tokens" | "output_tokens" | "cache_read_input_tokens" | "cache_creation_input_tokens" | "cache_creation">,
  price: ModelPrice,
  defaultTtl: "5m" | "1h",
): number {
  const creation = entry.cache_creation_input_tokens ?? 0;
  const oneHour = entry.cache_creation?.ephemeral_1h_input_tokens ?? (defaultTtl === "1h" ? creation : 0);
  const fiveMin = entry.cache_creation?.ephemeral_5m_input_tokens ?? (defaultTtl === "1h" ? 0 : creation);
  return (
    entry.input_tokens * price.input +
    fiveMin * price.input * 1.25 +
    oneHour * price.input * 2 +
    (entry.cache_read_input_tokens ?? 0) * price.cacheRead +
    entry.output_tokens * price.output
  );
}

/** usage.iterations 에 fallback 실행이 있었는지 */
export function usedFallback(usage: Pick<UsageLike, "iterations">): boolean {
  return (usage.iterations ?? []).some((it) => it.type === "fallback_message");
}

/** 호출 한 번의 원가 (USD). requestedModel = 요청한 모델, defaultTtl = system 캐시 TTL 설정 */
export function computeCostUsd(usage: UsageLike, requestedModel: string, defaultTtl: "5m" | "1h" = "5m"): number {
  let micro: number;
  if (usedFallback(usage)) {
    micro = (usage.iterations ?? [])
      .filter((it) => it.type === "message" || it.type === "fallback_message")
      .reduce((sum, it) => sum + entryCost(it, priceOf(it.model || requestedModel), defaultTtl), 0);
  } else {
    micro = entryCost(usage, priceOf(requestedModel), defaultTtl);
  }
  // 소수 여덟째 자리까지 (부동소수 찌꺼기 정리)
  return Math.round((micro / 1_000_000) * 1e8) / 1e8;
}
