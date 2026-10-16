import "server-only";
import { NextResponse } from "next/server";
import { CheckConfigError } from "@/lib/checks/copy";
import { createGeneration, updateGeneration } from "@/lib/db";
import { getAiMode } from "@/lib/env";
import { aiErrorResponse, handleAiRouteError, HttpError } from "@/lib/http";
import { AiGateError, enterAiGate } from "@/lib/quota/gate";
import type { FeatureId, P9Status, PromptId, SessionUser, Shop } from "@/lib/types";
import { isMockInjectKind, type MockInjectKind } from "../mock";
import { uniqueWarnings, type PipelineFail, type PipelineOk, type PipelineResult } from "../pipeline/common";
import { promptVersionOf, schemaVersionOf } from "../prompts";
import { AiRun } from "../runtime/run";
import type { AiResult, QuotaRemaining } from "../types";

/**
 * AI 기능 하나를 실행하는 공통 순서 (모든 /api/ai/* 가 쓴다).
 *   1. 문지기: 요금제 권한 → 구독 → 속도 제한 → 잠금 → 남은 횟수 → 하루 한도 (src/lib/quota/gate.ts)
 *   2. 준비: 입력 확인·근거 데이터 확인 (없으면 AI 를 부르지 않고 missing_data)
 *   3. 실행: 프롬프트 호출 → 검사 → 자동 재생성 (src/lib/ai/pipeline)
 *   4. 저장: 성공하면 shops/{shopId}/generations 에 원본 + promptVersion + sourceHash
 *   5. 기록: 모든 호출을 aiUsage 에 (오류 포함, finally). 저장된 첫 호출만 횟수에 넣는다.
 * 채택된 문구(content/landing·banners, posts)는 여기서 쓰지 않는다 (각 화면 모듈이 고른 것만 저장).
 */

export interface EngineOptions {
  /** mock 위반 넣기 (개발·테스트 전용, production 에서는 언제나 null) */
  mockInject: MockInjectKind | null;
}

/**
 * 요청에서 엔진 옵션을 읽는다.
 * AI_MOCK_INJECT(환경 변수) 또는 x-ai-mock-inject 헤더 — production 이 아니고 mock 모드일 때만 받는다.
 */
export function engineOptionsFrom(request: Request): EngineOptions {
  const allowed = process.env.NODE_ENV !== "production" && getAiMode() === "mock";
  if (!allowed) return { mockInject: null };
  const value = request.headers.get("x-ai-mock-inject") ?? process.env.AI_MOCK_INJECT ?? null;
  return { mockInject: isMockInjectKind(value) ? value : null };
}

export interface GenerationDraft {
  promptId: PromptId;
  params: unknown;
  output: unknown;
  sourceHash: string;
  p9Status?: P9Status;
  warnings: string[];
}

export type Prepared<P> = { ok: true; value: P } | PipelineFail;

export interface FeatureRun<P, T> {
  user: SessionUser;
  shop: Shop;
  feature: FeatureId;
  /** P7 의 plan / suggest */
  mode?: string;
  options: EngineOptions;
  /** 횟수 차감 대상 호출을 찾을 프롬프트 (예: P1 은 ["P1", "P2"]) */
  countedPromptIds: PromptId[];
  /** AI 를 부르기 전 준비 (근거 데이터가 없으면 missing_data) */
  prepare: () => Promise<Prepared<P>>;
  execute: (run: AiRun, prepared: P) => Promise<PipelineResult<T>>;
  /** 저장할 생성 기록들. 첫 번째 id 가 응답의 generationId */
  generations: (result: PipelineOk<T>, prepared: P) => GenerationDraft[];
  /** 화면에 보낼 data */
  respond: (result: PipelineOk<T>, prepared: P, generationIds: string[]) => unknown;
  /** 생성 기록을 저장한 뒤 할 일 (예: P9 상태 기록). 실패해도 응답은 그대로 */
  afterSave?: (result: PipelineOk<T>, prepared: P, generationIds: string[]) => Promise<void>;
}

/** 생성 기록이 쓰는 프롬프트 (aiUsageIds 를 나눌 때) */
function familyOf(promptId: PromptId): PromptId[] {
  if (promptId === "P1") return ["P1", "P2"];
  if (promptId === "P5.intro" || promptId === "P5.news") return ["P5.intro", "P5.news"];
  return [promptId];
}

function decrement(remaining: QuotaRemaining | null): QuotaRemaining | null {
  if (!remaining) return null;
  return { ...remaining, used: remaining.used + 1, remaining: Math.max(0, remaining.remaining - 1) };
}

export async function runFeature<P, T>(f: FeatureRun<P, T>): Promise<NextResponse> {
  const gate = await enterAiGate({ user: f.user, shop: f.shop, feature: f.feature, mode: f.mode });
  try {
    const prepared = await f.prepare();
    if (!prepared.ok) {
      return aiErrorResponse(prepared.status, prepared.reason, prepared.message, { remaining: gate.remaining, missingInfo: prepared.missingInfo });
    }
    const run = new AiRun({
      shopId: f.shop.id,
      plan: f.shop.plan,
      triggeredBy: gate.actor,
      mode: getAiMode(),
      dailyUsed: gate.dailyUsed,
      mockInject: f.options.mockInject,
    });
    let result: PipelineResult<T> | null = null;
    const generationIds: string[] = [];
    const drafts: GenerationDraft[] = [];
    let saved = false;
    let counted: number | null = null;
    try {
      result = await f.execute(run, prepared.value);
      if (result.ok) {
        drafts.push(...f.generations(result, prepared.value));
        for (const draft of drafts) {
          const generation = await createGeneration(f.shop.id, {
            promptId: draft.promptId,
            promptVersion: promptVersionOf(draft.promptId),
            schemaVersion: schemaVersionOf(draft.promptId),
            params: draft.params,
            output: draft.output,
            sourceHash: draft.sourceHash,
            triggeredBy: gate.actor,
            triggeredByUid: f.user.uid,
            ...(draft.p9Status ? { p9Status: draft.p9Status } : {}),
            warnings: draft.warnings.slice(0, 50),
            aiUsageIds: [],
          });
          generationIds.push(generation.id);
        }
        saved = true;
      }
    } finally {
      counted = saved && gate.counted ? run.firstContributing(f.countedPromptIds) : null;
      await run.flush({ generationSaved: saved, countedLocal: counted });
      for (const [i, id] of generationIds.entries()) {
        const ids = run.usageIdsFor(familyOf(drafts[i].promptId));
        if (ids.length > 0) {
          await updateGeneration(f.shop.id, id, { aiUsageIds: ids }).catch((err: Error) =>
            console.error(`[ai] 생성 기록에 aiUsage id 를 남기지 못했어요 shop=${f.shop.id}`, err.message),
          );
        }
      }
    }
    if (!result.ok) {
      return aiErrorResponse(result.status, result.reason, result.message, { remaining: gate.remaining, missingInfo: result.missingInfo });
    }
    if (f.afterSave) {
      await f.afterSave(result, prepared.value, generationIds).catch((err: Error) => console.error("[ai] 저장 뒤 작업 실패", err.message));
    }
    const body: AiResult<unknown> = {
      ok: true,
      data: f.respond(result, prepared.value, generationIds),
      generationId: generationIds[0] ?? null,
      remaining: counted !== null ? decrement(gate.remaining) : gate.remaining,
      warnings: [...uniqueWarnings(result.warnings), ...result.notes].slice(0, 60),
      mode: run.mode,
    };
    return NextResponse.json(body);
  } finally {
    await gate.release();
  }
}

/** AI API 의 catch 에서 부른다. 모든 실패를 AiResult 실패 모양으로 */
export function handleEngineError(err: unknown): NextResponse {
  if (err instanceof AiGateError) {
    const res = aiErrorResponse(err.status, err.reason, err.message, { remaining: err.remaining });
    if (err.retryAfterSec) res.headers.set("Retry-After", String(err.retryAfterSec));
    return res;
  }
  if (err instanceof CheckConfigError) {
    console.error("[ai] 설정 오류 (저장하지 않음)", err.message);
    return aiErrorResponse(500, "internal_error", "설정 오류로 만들지 못했어요. 운영자에게 알려 주세요.");
  }
  if (err instanceof HttpError) return handleAiRouteError(err);
  return handleAiRouteError(err);
}

/** 입력 오류 (400) */
export function invalid(message: string): PipelineFail {
  return { ok: false, reason: "invalid_request", message, status: 400 };
}

/** 없음 (404) */
export function notFound(message: string): PipelineFail {
  return { ok: false, reason: "not_found", message, status: 404 };
}

/** 근거 데이터 없음 (400, AI 를 부르지 않음) */
export function missingFor(message: string, missingInfo: string[]): PipelineFail {
  return { ok: false, reason: "missing_data", message, status: 400, missingInfo };
}
