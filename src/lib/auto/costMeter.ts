import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/**
 * 실제 원가 계량 (2026-11-24 사용자 "fal 이랑 claude 실제 건당 원가 재줘", 요금제·확장 전략 발표 전 할 일 4번).
 * 요청 하나(분석 한 번 · 칸 하나 그리기)마다 계량기를 하나 두고, Claude 호출의 실제 토큰(usage)과 fal 그림 장수를 더한다.
 * 결과는 관리자 응답에만 싣는다 (손님 화면·기록에는 나가지 않음). 글자 검사에서 떨어진 그림도 fal 값은 나가므로 같이 센다.
 * 가격 = 2026-11 공식 가격표: Claude Sonnet 5.5 $2 입력 · $10 출력(생각 토큰 포함) · $0.10 캐시 읽기 · $2.5 캐시 쓰기(5분) / 100만 토큰,
 * fal 나노 바나나 프로(2K) 그림 한 장 $0.15. 환율은 plans.ts RENDER_WON(218원 = $0.15)과 같은 약 1,450원.
 */
export const USD_KRW = 1450;

const CLAUDE_USD_PER_MTOK: Readonly<Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }>> = {
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
};
const FAL_USD_PER_IMAGE: Readonly<Record<string, number>> = {
  "fal-ai/nano-banana-pro/edit": 0.15,
  "fal-ai/nano-banana-pro": 0.15,
};

export type Meter = {
  claude: { calls: number; input: number; output: number; cacheRead: number; cacheWrite: number; usd: number };
  fal: { calls: number; images: number; usd: number };
  /** 구글 직접 (Vertex AI 나노 바나나 프로, 2026-11-25) — 토큰으로 계산한 실제 값 */
  google: { calls: number; images: number; usd: number; error?: string };
};
type ClaudeUsage = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };

const store = new AsyncLocalStorage<Meter>();

export function newMeter(): Meter {
  return { claude: { calls: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, usd: 0 }, fal: { calls: 0, images: 0, usd: 0 }, google: { calls: 0, images: 0, usd: 0 } };
}

/** fn 안에서 일어난 호출을 m 에 센다 */
export function withMeter<T>(m: Meter, fn: () => Promise<T>): Promise<T> {
  return store.run(m, fn);
}

/** Claude 응답 하나 (계량기 밖이면 아무것도 안 함). 가격표에 없는 모델은 Sonnet 5.5 값으로 어림 */
export function meterClaude(model: string, usage: ClaudeUsage | null | undefined): void {
  const m = store.getStore();
  if (!m || !usage) return;
  const p = CLAUDE_USD_PER_MTOK[model] ?? CLAUDE_USD_PER_MTOK["claude-sonnet-5-5"];
  const read = usage.cache_read_input_tokens ?? 0;
  const write = usage.cache_creation_input_tokens ?? 0;
  m.claude.calls += 1;
  m.claude.input += usage.input_tokens;
  m.claude.output += usage.output_tokens;
  m.claude.cacheRead += read;
  m.claude.cacheWrite += write;
  m.claude.usd += (usage.input_tokens * p.input + usage.output_tokens * p.output + read * p.cacheRead + write * p.cacheWrite) / 1_000_000;
}

/** fal 그림 요청 하나 (계량기 밖이면 아무것도 안 함) */
export function meterFal(model: string, images = 1): void {
  const m = store.getStore();
  if (!m) return;
  m.fal.calls += 1;
  m.fal.images += images;
  m.fal.usd += (FAL_USD_PER_IMAGE[model] ?? 0.15) * images;
}

/** 구글 그림 한 장 (계량기 밖이면 아무것도 안 함). usd = 응답 토큰으로 계산한 값 (googleImageCostUsd) */
export function meterGoogle(usd: number): void {
  const m = store.getStore();
  if (!m) return;
  m.google.calls += 1;
  m.google.images += 1;
  m.google.usd += usd;
}

/** 구글 그림 실패 이유 (관리자 응답에서 연결 상태를 보려고, 마지막 것만) */
export function meterGoogleFail(reason: string): void {
  const m = store.getStore();
  if (m) m.google.error = reason.slice(0, 160);
}

/** 관리자 응답에 싣는 모양 (원 단위 반올림) */
export function meterSummary(m: Meter) {
  const won = (usd: number) => Math.round(usd * USD_KRW);
  return {
    won: won(m.claude.usd + m.fal.usd + m.google.usd),
    claudeWon: won(m.claude.usd),
    falWon: won(m.fal.usd),
    googleWon: won(m.google.usd),
    claude: { ...m.claude, usd: Number(m.claude.usd.toFixed(5)) },
    fal: { ...m.fal, usd: Number(m.fal.usd.toFixed(4)) },
    google: { ...m.google, usd: Number(m.google.usd.toFixed(4)) },
  };
}
