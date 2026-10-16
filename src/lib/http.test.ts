import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  aiErrorResponse,
  aiNotImplemented,
  aiReasonFor,
  assertSameOrigin,
  handleAiRouteError,
  handleRouteError,
  HttpError,
  readJson,
} from "./http";

describe("AI API 응답 (AiResult 모양)", () => {
  it("준비 중 API 는 reason·message·remaining 을 돌려준다 (code 아님)", async () => {
    const res = aiNotImplemented("모듈 A · P1");
    expect(res.status).toBe(501);
    const body = await res.json();
    expect(body).toEqual({ ok: false, reason: "not_implemented", message: "준비 중인 기능이에요. (모듈 A · P1)", remaining: null });
    expect(body).not.toHaveProperty("code");
  });

  it("HttpError(401·403) 도 AiResult 실패 모양으로 바뀐다", async () => {
    const res = handleAiRouteError(new HttpError(403, "forbidden", "이 가게를 다룰 권한이 없어요."));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ ok: false, reason: "forbidden", message: "이 가게를 다룰 권한이 없어요.", remaining: null });
  });

  it("예상하지 못한 오류는 500 internal_error", async () => {
    const original = console.error;
    console.error = () => {};
    try {
      const res = handleAiRouteError(new Error("boom"));
      expect(res.status).toBe(500);
      expect((await res.json()).reason).toBe("internal_error");
    } finally {
      console.error = original;
    }
  });

  it("missingInfo 를 넘기면 같이 내려간다", async () => {
    const res = aiErrorResponse(400, "missing_data", "메뉴를 먼저 넣어 주세요.", { missingInfo: ["menus"] });
    expect(await res.json()).toMatchObject({ reason: "missing_data", missingInfo: ["menus"], remaining: null });
  });

  it("이름이 다른 code 는 가까운 reason 으로", () => {
    expect(aiReasonFor("conflict")).toBe("invalid_request");
    expect(aiReasonFor("quota_exceeded")).toBe("quota_exceeded");
  });
});

describe("일반 API 응답", () => {
  it("handleRouteError 는 { ok, code, message } 모양", async () => {
    const res = handleRouteError(new HttpError(404, "not_found", "가게를 찾을 수 없어요."));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, code: "not_found", message: "가게를 찾을 수 없어요." });
  });
});

describe("다른 사이트에서 보낸 요청 막기 (CSRF)", () => {
  const schema = z.object({ idToken: z.string() });
  const url = "http://localhost:3100/api/auth/session";

  function post(headers: Record<string, string>, body = JSON.stringify({ idToken: "t" })) {
    return new Request(url, { method: "POST", headers: { host: "localhost:3100", ...headers }, body });
  }

  async function statusOf(promise: Promise<unknown>) {
    try {
      await promise;
      return 200;
    } catch (err) {
      return err instanceof HttpError ? err.status : -1;
    }
  }

  it("우리 화면에서 보낸 JSON 요청은 통과한다", async () => {
    const request = post({
      "content-type": "application/json",
      origin: "http://localhost:3100",
      "sec-fetch-site": "same-origin",
    });
    expect(await readJson(request, schema)).toEqual({ idToken: "t" });
  });

  it("APP_URL 주소에서 온 요청도 통과한다", async () => {
    const request = post({ "content-type": "application/json; charset=utf-8", origin: "http://localhost:3000" });
    expect(await statusOf(readJson(request, schema))).toBe(200);
  });

  it("Origin·Sec-Fetch-Site 가 없는 요청(서버끼리·테스트 도구)은 통과한다", async () => {
    expect(await statusOf(readJson(post({ "content-type": "application/json" }), schema))).toBe(200);
  });

  it("JSON 이 아닌 요청(다른 사이트의 form 전송)은 415", async () => {
    const request = post({ "content-type": "text/plain" }, '{"idToken":"attacker"}');
    expect(await statusOf(readJson(request, schema))).toBe(415);
    expect(await statusOf(readJson(post({}, '{"idToken":"attacker"}'), schema))).toBe(415);
  });

  it("다른 사이트의 Origin 이면 403", async () => {
    const request = post({ "content-type": "application/json", origin: "https://evil.example" });
    expect(await statusOf(readJson(request, schema))).toBe(403);
    expect(() => assertSameOrigin(post({ origin: "null" }))).toThrow(HttpError);
  });

  it("Sec-Fetch-Site 가 cross-site·same-site 면 403", async () => {
    expect(() => assertSameOrigin(post({ "sec-fetch-site": "cross-site" }))).toThrow(HttpError);
    expect(() => assertSameOrigin(post({ "sec-fetch-site": "same-site" }))).toThrow(HttpError);
    expect(() => assertSameOrigin(post({ "sec-fetch-site": "same-origin" }))).not.toThrow();
  });
});
