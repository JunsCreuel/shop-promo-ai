import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { channelsFor, type ChannelSpec } from "@/config/channels";
import type { EventIndustry } from "@/config/bannedExpressions";
import { feedExamplesFor } from "@/config/feed-examples";
import { hashtagsFor } from "@/config/hashtags";
import { AUTO_MODEL, getClient } from "@/lib/auto/analyze";
import { computeCostUsd } from "@/lib/ai/runtime/cost";
import type { Country, Language } from "@/lib/locale/locales";
import { PROMPTS } from "./prompts";
import type { EventFacts, EventInput } from "./schema";
import { outputJsonSchema, parseOutput, verifyPlan, type Failure, type PlanOutput } from "./verify";

/**
 * 행사 홍보 세트 2단계: 세트 기획 (2026-11-13). Claude 를 한 번 불러 모든 채널 문구를 JSON 하나로 받는다.
 * 채널·글자 수는 config/channels.ts, 지시문은 lib/event/prompts/{언어}.ts, 검사는 verify.ts.
 * 형식이 틀리거나 검사에서 떨어지면 → 어디서 왜 떨어졌는지 붙여 한 번 더 → 또 떨어지면 오류 (최대 2번 호출).
 */

export const PLAN_MODEL = AUTO_MODEL;
const MAX_ATTEMPTS = 2;

export type PlanAttempt = { failures: Failure[]; costUsd: number; ms: number };
export type PlanRun =
  | { ok: true; plan: PlanOutput; attempts: PlanAttempt[]; costUsd: number; ms: number; promptVersion: string; model: string }
  | { ok: false; reason: "failed" | "refusal" | "api"; failures: Failure[]; attempts: PlanAttempt[]; costUsd: number; ms: number; promptVersion: string; model: string; last?: PlanOutput };

export type PlanInput = { country: Country; language: Language; industry: EventIndustry; facts: EventFacts; input: EventInput; phoneDigits: string };

/** 채널 설정으로 지시문 만들기 (채널 이름·글자 수를 코드에 박지 않음) */
export function buildRequest(p: PlanInput, channels: ChannelSpec[] = channelsFor(p.country)): string {
  const L = PROMPTS[p.language];
  const blocks = channels.map((c) => [`[${c.id}] ${L.CHANNEL_TEXT[c.id]}`, ...c.fields.map(L.fieldLine), ...(c.must?.length ? [L.channelMustLine(c.must)] : [])].join("\n"));
  // 업종 예시는 본문만 (참고 포인트는 사람이 보는 메모라 넣지 않음), 추천 해시태그는 있을 때만
  const examples = feedExamplesFor(p.country, p.industry).map((e) => e.body);
  return L.requestText(L.factsBlock(p.facts, p.input.intro), blocks.join("\n\n"), [L.examplesBlock(examples), L.hashtagBlock(hashtagsFor(p.country, p.industry))]);
}

export async function generatePlan(p: PlanInput): Promise<PlanRun> {
  const L = PROMPTS[p.language];
  const channels = channelsFor(p.country);
  const schema = outputJsonSchema(channels);
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: buildRequest(p, channels) }];
  const attempts: PlanAttempt[] = [];
  const t0 = Date.now();
  const base = { promptVersion: L.PROMPT_VERSION, model: PLAN_MODEL };
  const total = () => attempts.reduce((n, a) => n + a.costUsd, 0);
  let last: PlanOutput | undefined;
  let failures: Failure[] = [];

  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const t = Date.now();
    let res: Anthropic.Message;
    try {
      res = await getClient().messages.create({
        model: PLAN_MODEL,
        max_tokens: 8000,
        system: L.SYSTEM,
        messages,
        output_config: { effort: "low", format: { type: "json_schema", schema } },
      });
    } catch (e) {
      console.warn("[event/plan] API 오류", e instanceof Anthropic.APIError ? e.status : "network");
      return { ok: false, reason: "api", failures, attempts, costUsd: total(), ms: Date.now() - t0, ...base, last };
    }
    const costUsd = computeCostUsd(res.usage, PLAN_MODEL);
    if (res.stop_reason === "refusal") {
      attempts.push({ failures: [], costUsd, ms: Date.now() - t });
      return { ok: false, reason: "refusal", failures, attempts, costUsd: total(), ms: Date.now() - t0, ...base, last };
    }
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    const parsed = parseOutput(json, channels);
    failures = parsed.ok ? verifyPlan(parsed.plan, p, channels) : parsed.failures;
    if (parsed.ok) last = parsed.plan;
    attempts.push({ failures, costUsd, ms: Date.now() - t });
    if (parsed.ok && failures.length === 0) return { ok: true, plan: parsed.plan, attempts, costUsd: total(), ms: Date.now() - t0, ...base };
    // 다시 만들 때: 방금 쓴 결과 + 어디서 왜 떨어졌는지
    messages.push({ role: "assistant", content: text || "{}" }, { role: "user", content: L.retryText(failures) });
  }
  return { ok: false, reason: "failed", failures, attempts, costUsd: total(), ms: Date.now() - t0, ...base, last };
}
