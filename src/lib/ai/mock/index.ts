import "server-only";
import type { CheckShopContext } from "@/lib/checks/copy";
import type { PromptId, VisitNotes } from "@/lib/types";
import { PROMPTS } from "../prompts";
import { extractResponseText, parseResponse } from "../runtime/response";
import type { CallMeta, RawRunResult, RunMeta, UsageRecorder } from "../runtime/types";
import type {
  P10Params,
  P1Params,
  P2Params,
  P3Params,
  P3_1Params,
  P4Params,
  P5IntroParams,
  P5NewsParams,
  P6Params,
  P7Params,
  P8DoneSummary,
  P8Params,
  P9CopyItem,
  P9Output,
  PromptShopData,
} from "../types";
import { mockBanner, mockConditions } from "./banner";
import { mockEventIdeas, mockInstagram, mockPlaceIntro, mockPlaceNews, mockReviewReply } from "./content";
import { mockLanding, mockSlot } from "./landing";
import { mockMonthlyPlan, mockMonthlyReport } from "./monthly";

/**
 * 가짜(mock) 호출. ANTHROPIC_API_KEY 가 없거나 AI_MODE=mock 일 때 실제 API 대신 쓴다.
 * - 같은 입력이면 같은 결과 (가게 데이터와 params 로 만든 한국어 문구, 숫자·금지어 없음)
 * - 실제 호출처럼 aiUsage 를 남긴다 (model "mock", 그럴듯한 토큰 수, 비용 0)
 * - AI_MOCK_INJECT=<검사 이름> (개발·테스트 전용): 첫 호출의 첫 후보가 그 검사를 어기게 만들어
 *   서버 검사와 자동 재생성 경로를 시험할 수 있다. 호출 단위: refusal, max_tokens, max_tokens_twice, api_error, invalid_json, schema_mismatch
 */

export const MOCK_MODEL = "mock";

export const MOCK_INJECT_KINDS = [
  // 호출 단위
  "refusal",
  "max_tokens",
  "max_tokens_twice",
  "api_error",
  "invalid_json",
  "schema_mismatch",
  // 첫 후보를 검사 위반으로
  "number",
  "numberWord",
  "priceLevel",
  "avoidWord",
  "bannedClaim",
  "unconditionalOffer",
  "regionGuess",
  "bookingRoute",
  "placeholder",
  "contact",
  "needsCheck",
  "format",
  "length",
  "duplicate",
  // P9 전용: block issue 하나 + 지어낸 issue 하나
  "p9block",
] as const;
export type MockInjectKind = (typeof MOCK_INJECT_KINDS)[number];

export function isMockInjectKind(value: string | null | undefined): value is MockInjectKind {
  return !!value && (MOCK_INJECT_KINDS as readonly string[]).includes(value);
}

export interface MockCall {
  promptId: PromptId;
  /** 태그에 넣기 전의 값들 (shop_data, params, owner_request …) */
  vars: Record<string, unknown>;
  checkCtx: CheckShopContext;
  /** 이 호출에 넣을 위반 (첫 호출만) */
  inject: MockInjectKind | null;
  /** 실제로 보낼 글의 길이 (토큰 수 흉내) */
  sizes: { system: number; data: number; rest: number };
}

const text = (v: unknown): string => (typeof v === "string" ? v : "");

function generate(call: MockCall): unknown {
  const data = call.vars.shop_data as PromptShopData;
  const ctx = call.checkCtx;
  const v = call.vars;
  switch (call.promptId) {
    case "P1":
      return mockLanding(data, v.params as P1Params, ctx);
    case "P2":
      return mockSlot(data, v.params as P2Params, {
        currentText: text(v.current_text),
        ownerRequest: text(v.owner_request),
        targetEvent: v.target_event,
        noticeInput: v.notice_input,
      }, ctx);
    case "P3": {
      const params = v.params as P3Params;
      return mockBanner(data, params, { bannerType: params.bannerType, season: params.season, targetEvent: v.target_event, noticeInput: v.notice_input }, ctx);
    }
    case "P3-1":
      return mockConditions(v.params as P3_1Params, v.target_event);
    case "P4":
      return mockInstagram(data, v.params as P4Params, { topicDetail: v.topic_detail, ownerRequest: text(v.owner_request) }, ctx);
    case "P5.intro":
      return mockPlaceIntro(data, v.params as P5IntroParams, { ownerRequest: text(v.owner_request) }, ctx);
    case "P5.news":
      return mockPlaceNews(data, v.params as P5NewsParams, { topicDetail: v.topic_detail, ownerRequest: text(v.owner_request) }, ctx);
    case "P6":
      return mockEventIdeas(data, v.params as P6Params, { ownerRequest: text(v.owner_request) });
    case "P7":
      return mockMonthlyPlan(data, v.params as P7Params, { visitNotes: (v.visit_notes as VisitNotes | null) ?? null });
    case "P8":
      return mockMonthlyReport(v.params as P8Params, { doneSummary: v.done_summary as P8DoneSummary, ownerNumbers: text(v.owner_numbers) });
    case "P9":
      return { verdict: "pass", issues: [] } satisfies P9Output;
    case "P10":
      return mockReviewReply(v.params as P10Params, { reviewText: text(v.review_text) }, ctx);
  }
}

function violatingText(kind: MockInjectKind, data: PromptShopData): string | null {
  switch (kind) {
    case "number":
      return "첫 방문 20% 할인";
    case "numberWord":
      return "한 시간이면 충분해요";
    case "priceLevel":
      return "가성비 좋은 관리";
    case "avoidWord":
      return `${data.avoidWords[0] ?? "저렴"}한 관리`;
    case "bannedClaim":
      return "피부 재생 관리";
    case "unconditionalOffer":
      return "누구나 받는 혜택";
    case "regionGuess":
      return "서면역 근처 관리실";
    case "bookingRoute":
      return data.booking.channel === "kakaoChannel" ? "전화 예약하기" : "카톡 상담하기";
    case "placeholder":
      return "{가격} 안내";
    case "contact":
      return "www.example.com";
    case "needsCheck":
      return "주차는 (확인 필요)";
    case "format":
      return "**편안한** 관리";
    case "length":
      return "편안".repeat(120);
    default:
      return null;
  }
}

/** 첫 후보를 위반 문구로 바꾼다 */
function injectContent(promptId: PromptId, output: unknown, kind: MockInjectKind, call: MockCall): unknown {
  const data = call.vars.shop_data as PromptShopData;
  const o = structuredClone(output) as Record<string, unknown>;
  if (promptId === "P9" && kind === "p9block") {
    const copy = ((call.vars.output as { copy?: P9CopyItem[] })?.copy ?? []).filter((c) => c.text);
    const first = copy[0];
    const issues = first
      ? [
          { path: first.path, issueType: "unsupportedFact", severity: "block", quote: [...first.text].slice(0, 4).join(""), reason: "(mock) 데이터로 확인되지 않는 내용처럼 보여요.", suggestion: "삭제" },
          { path: "없는.경로", issueType: "medicalClaim", severity: "block", quote: "지어낸 문제", reason: "(mock) 서버가 버려야 하는 issue", suggestion: "" },
        ]
      : [];
    return { verdict: "pass", issues };
  }
  const bad = kind === "duplicate" ? null : violatingText(kind, data);
  const replaceFirst = (list: unknown): void => {
    if (!Array.isArray(list) || list.length === 0) return;
    if (kind === "duplicate") {
      if (list.length > 1) list[0] = list[1];
      return;
    }
    list[0] = bad;
  };
  switch (promptId) {
    case "P1":
      replaceFirst((o.slots as Array<{ candidates: string[] }>)[0]?.candidates);
      break;
    case "P2":
    case "P10":
      replaceFirst(o.candidates);
      break;
    case "P3":
      replaceFirst((o.sizes as Array<{ slots: Array<{ candidates: string[] }> }>)[0]?.slots[0]?.candidates);
      break;
    case "P3-1": {
      const v = (o.versions as Array<{ text: string }>)[0];
      if (v) v.text = kind === "number" ? v.text.replace(/\d+/, (n) => String(Number(n) + 1)) : (bad ?? v.text);
      break;
    }
    case "P4":
      if (bad) o.hook = bad;
      else replaceFirst(o.imageText);
      break;
    case "P5.intro":
      if (bad) o.introText = bad;
      break;
    case "P5.news":
      if (bad) o.title = bad;
      break;
    case "P6": {
      const idea = (o.ideas as Array<{ name: string }>)[0];
      if (idea && bad) idea.name = bad;
      break;
    }
    case "P7": {
      const week = (o.weeks as Array<{ theme: string }>)[0];
      if (week) week.theme = kind === "number" ? "이번 달 홍보 3배 늘리기" : (bad ?? week.theme);
      break;
    }
    case "P8": {
      const s = (o.nextMonthSuggestions as Array<{ title: string }>)[0];
      if (s && bad) s.title = kind === "number" ? "예약 30% 늘리기" : bad;
      break;
    }
  }
  return o;
}

const approxTokens = (chars: number) => Math.max(1, Math.ceil(chars / 1.8));

export interface MockRunOpts {
  maxTokens?: number;
  stream?: boolean;
  meta: RunMeta;
  recorder: UsageRecorder;
}

/** runPrompt 와 같은 모양의 가짜 호출 */
export async function runMockPrompt(call: MockCall, opts: MockRunOpts): Promise<RawRunResult> {
  const cfg = PROMPTS[call.promptId];
  const maxTokens = opts.maxTokens ?? cfg.maxTokens;
  const stream = opts.stream ?? (cfg.stream || maxTokens > 16000);
  const started = Date.now();
  const requestId = `mock_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const meta = (latencyMs: number): CallMeta => ({ ...opts.meta, maxTokens, stream, latencyMs });

  if (call.inject === "api_error") {
    opts.recorder.recordError(call.promptId, cfg, new Error("mock api error"), meta(Date.now() - started), {
      errorType: "server",
      httpStatus: 500,
      requestId,
    });
    return { ok: false, reason: "api_error" };
  }

  let output = generate(call);
  if (call.inject && !["refusal", "max_tokens", "max_tokens_twice", "invalid_json", "schema_mismatch"].includes(call.inject)) {
    output = injectContent(call.promptId, output, call.inject, call);
  }
  let body = JSON.stringify(output);
  let stopReason = "end_turn";
  let stopDetails: { category: string | null } | null = null;
  if (call.inject === "refusal") {
    body = "";
    stopReason = "refusal";
    stopDetails = { category: "cyber" };
  } else if (call.inject === "max_tokens" || call.inject === "max_tokens_twice") {
    body = body.slice(0, Math.floor(body.length / 2));
    stopReason = "max_tokens";
  } else if (call.inject === "invalid_json") {
    body = `${body.slice(0, 20)} (끝나지 않은 JSON`;
  } else if (call.inject === "schema_mismatch") {
    body = JSON.stringify({ unexpected: true });
  }

  const content = [
    { type: "thinking", thinking: "" },
    ...(body ? [{ type: "text", text: body }] : []),
  ];
  opts.recorder.recordUsage(
    call.promptId,
    cfg,
    {
      model: MOCK_MODEL,
      stop_reason: stopReason,
      stop_details: stopDetails,
      usage: {
        input_tokens: approxTokens(call.sizes.rest),
        output_tokens: approxTokens(body.length) + 180, // 생각 토큰 흉내
        cache_read_input_tokens: approxTokens(call.sizes.system + call.sizes.data),
        cache_creation_input_tokens: 0,
      },
    },
    meta(Date.now() - started),
    requestId,
  );

  if (stopReason === "refusal") return { ok: false, reason: "refusal", stopCategory: stopDetails?.category ?? null };
  if (stopReason === "max_tokens") return { ok: false, reason: "max_tokens" };
  return parseResponse(cfg, extractResponseText(content));
}
