import Anthropic from "@anthropic-ai/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { P0_COMMON, PROMPTS } from "../prompts";
import { buildRequestBody, errorType, runPrompt, setAnthropicClientForTests } from "./live";
import type { CallMeta, ResponseLike, UsageRecorder } from "./types";

/** 실제 API 를 부르지 않는다: 가짜 클라이언트로 요청 모양과 응답 처리를 확인한다 */

const create = vi.fn();
const stream = vi.fn();
setAnthropicClientForTests({ beta: { messages: { create, stream } } });

function recorder() {
  const usage: Array<{ res: ResponseLike; meta: CallMeta; requestId: string | null }> = [];
  const errors: Array<{ info: { errorType: string; httpStatus: number | null } }> = [];
  const r: UsageRecorder = {
    recordUsage: (_id, _cfg, res, meta, requestId) => usage.push({ res, meta, requestId }),
    recordError: (_id, _cfg, _err, _meta, info) => errors.push({ info }),
  };
  return { r, usage, errors };
}

const meta = { triggeredBy: "owner" as const, repairRound: 0, retryOfLocal: null };
const okMessage = (text: string, extra: Partial<ResponseLike> & { content?: unknown[] } = {}) => ({
  model: "claude-opus-5-5",
  stop_reason: "end_turn",
  stop_details: null,
  usage: { input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, iterations: null },
  content: [{ type: "thinking", thinking: "" }, { type: "text", text }],
  _request_id: "req_1",
  ...extra,
});

beforeEach(() => {
  create.mockReset();
  stream.mockReset();
});

describe("buildRequestBody — 문서의 호출 코드 뼈대", () => {
  const body = buildRequestBody(PROMPTS.P2, "<shop_data>\n{}\n</shop_data>", "<params>…", 16000);

  it("모델·베타·fallback·effort·스키마", () => {
    expect(body.model).toBe("claude-opus-5-5");
    expect(body.betas).toEqual(["server-side-fallback-2026-07-01"]);
    expect(body.fallbacks).toBe("default");
    expect(body.max_tokens).toBe(16000);
    expect(body.output_config).toEqual({ effort: "low", format: { type: "json_schema", schema: PROMPTS.P2.schema } });
  });

  it("thinking 파라미터는 보내지 않는다", () => {
    expect(body).not.toHaveProperty("thinking");
  });

  it("system = [P0(cache), 작업 지시(cache)], user = [가게 데이터(cache), 나머지(캐시 없음)]", () => {
    expect(body.system).toEqual([
      { type: "text", text: P0_COMMON, cache_control: { type: "ephemeral" } },
      { type: "text", text: PROMPTS.P2.task, cache_control: { type: "ephemeral" } },
    ]);
    expect(body.messages).toEqual([
      {
        role: "user",
        content: [
          { type: "text", text: "<shop_data>\n{}\n</shop_data>", cache_control: { type: "ephemeral" } },
          { type: "text", text: "<params>…" },
        ],
      },
    ]);
  });

  it("1시간 TTL 이면 system 블록 1·2 모두 ttl 1h", () => {
    const b = buildRequestBody({ ...PROMPTS.P2, systemCacheTtl: "1h" }, "d", "r", 16000);
    const system = b.system as Array<{ cache_control: unknown }>;
    expect(system.map((s) => s.cache_control)).toEqual([
      { type: "ephemeral", ttl: "1h" },
      { type: "ephemeral", ttl: "1h" },
    ]);
  });
});

describe("runPrompt", () => {
  it("16000 이하는 create, 생각 블록을 건너뛰고 글 블록을 JSON 으로 읽는다", async () => {
    create.mockResolvedValue(okMessage(JSON.stringify({ candidates: ["a"], notApplied: "", missingInfo: [] })));
    const { r, usage } = recorder();
    const result = await runPrompt("P2", "d", "r", { meta, recorder: r });
    expect(create).toHaveBeenCalledTimes(1);
    expect(stream).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: true, data: { candidates: ["a"], notApplied: "", missingInfo: [] } });
    expect(usage[0].requestId).toBe("req_1");
    expect(usage[0].meta).toMatchObject({ maxTokens: 16000, stream: false });
  });

  it("max_tokens 가 16000 을 넘으면 stream().finalMessage() 로, 시간 제한 600초", async () => {
    const finalMessage = vi.fn().mockResolvedValue(okMessage(JSON.stringify({ candidates: [], notApplied: "", missingInfo: [] })));
    stream.mockReturnValue({ finalMessage, request_id: "req_s" });
    const { r, usage } = recorder();
    await runPrompt("P2", "d", "r", { maxTokens: 64000, meta, recorder: r });
    expect(stream).toHaveBeenCalledWith(expect.objectContaining({ max_tokens: 64000 }), { timeout: 600_000 });
    expect(usage[0]).toMatchObject({ requestId: "req_s", meta: { stream: true, maxTokens: 64000 } });
  });

  it("P7 은 언제나 스트리밍 (설정)", async () => {
    stream.mockReturnValue({ finalMessage: vi.fn().mockResolvedValue(okMessage("{}")), request_id: null });
    await runPrompt("P7", "d", "r", { meta, recorder: recorder().r });
    expect(stream).toHaveBeenCalled();
  });

  it("fallback 블록 앞(거절한 모델)의 글은 버리고 뒤의 글만 읽는다", async () => {
    create.mockResolvedValue(
      okMessage("", {
        content: [
          { type: "text", text: '{"candidates": ["잘린' },
          { type: "fallback", from: { model: "claude-opus-5-5" }, to: { model: "claude-opus-5" } },
          { type: "text", text: JSON.stringify({ candidates: ["b"], notApplied: "", missingInfo: [] }) },
        ],
      }),
    );
    const result = await runPrompt("P2", "d", "r", { meta, recorder: recorder().r });
    expect(result).toEqual({ ok: true, data: { candidates: ["b"], notApplied: "", missingInfo: [] } });
  });

  it("stop_reason 이 end_turn 이 아니면 저장하지 않는다 (refusal 은 분류를 남김)", async () => {
    create.mockResolvedValue(okMessage("", { stop_reason: "refusal", stop_details: { category: "cyber" } }));
    expect(await runPrompt("P2", "d", "r", { meta, recorder: recorder().r })).toEqual({ ok: false, reason: "refusal", stopCategory: "cyber" });
    create.mockResolvedValue(okMessage('{"a"', { stop_reason: "max_tokens" }));
    expect(await runPrompt("P2", "d", "r", { meta, recorder: recorder().r })).toEqual({ ok: false, reason: "max_tokens" });
  });

  it("글이 없거나 JSON 이 아니거나 스키마와 다르면 실패", async () => {
    create.mockResolvedValue(okMessage("", { content: [{ type: "thinking", thinking: "" }] }));
    expect(await runPrompt("P2", "d", "r", { meta, recorder: recorder().r })).toEqual({ ok: false, reason: "no_text" });
    create.mockResolvedValue(okMessage("{not json"));
    expect(await runPrompt("P2", "d", "r", { meta, recorder: recorder().r })).toEqual({ ok: false, reason: "invalid_json" });
    create.mockResolvedValue(okMessage(JSON.stringify({ candidates: "x" })));
    expect(await runPrompt("P2", "d", "r", { meta, recorder: recorder().r })).toEqual({ ok: false, reason: "schema_mismatch" });
  });

  it("API 오류도 기록한다 (토큰 0, errorType, httpStatus)", async () => {
    create.mockRejectedValue(new Anthropic.RateLimitError(429, { type: "error" }, "rate", new Headers()));
    const { r, errors, usage } = recorder();
    expect(await runPrompt("P2", "d", "r", { meta, recorder: r })).toEqual({ ok: false, reason: "api_error" });
    expect(usage).toHaveLength(0);
    expect(errors[0].info).toMatchObject({ errorType: "rate_limit", httpStatus: 429 });
  });
});

describe("errorType — 문서의 분류", () => {
  it("시간 초과·연결·429·400·5xx·그 밖", () => {
    expect(errorType(new Anthropic.APIConnectionTimeoutError())).toBe("timeout");
    expect(errorType(new Anthropic.APIConnectionError({ message: "x" }))).toBe("connection");
    expect(errorType(new Anthropic.RateLimitError(429, {}, "x", new Headers()))).toBe("rate_limit");
    expect(errorType(new Anthropic.BadRequestError(400, {}, "x", new Headers()))).toBe("bad_request");
    expect(errorType(new Anthropic.InternalServerError(500, {}, "x", new Headers()))).toBe("server");
    expect(errorType(new Anthropic.NotFoundError(404, {}, "x", new Headers()))).toBe("http_404");
    expect(errorType(new Error("x"))).toBe("unknown");
  });
});
