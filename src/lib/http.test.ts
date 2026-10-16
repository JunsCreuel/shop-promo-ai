import { describe, expect, it } from "vitest";
import { aiErrorResponse, aiNotImplemented, aiReasonFor, handleAiRouteError, handleRouteError, HttpError } from "./http";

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
