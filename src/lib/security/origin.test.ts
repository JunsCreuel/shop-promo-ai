import { describe, expect, it } from "vitest";
import { isAllowedApiRequest, isCsrfExempt } from "./origin";

const base = {
  method: "POST",
  pathname: "/api/shop",
  origin: null as string | null,
  referer: null as string | null,
  requestHosts: ["localhost:3000"],
  appUrl: "https://shop.example",
};

describe("isAllowedApiRequest (CSRF)", () => {
  it("GET·HEAD·OPTIONS 는 통과", () => {
    for (const method of ["GET", "HEAD", "OPTIONS"]) {
      expect(isAllowedApiRequest({ ...base, method, origin: "https://evil.example" })).toBe(true);
    }
  });
  it("API 가 아니면 상관없음", () => {
    expect(
      isAllowedApiRequest({ ...base, pathname: "/dashboard", origin: "https://evil.example" }),
    ).toBe(true);
  });
  it("같은 Host 나 APP_URL 의 Origin 은 통과", () => {
    expect(isAllowedApiRequest({ ...base, origin: "http://localhost:3000" })).toBe(true);
    expect(isAllowedApiRequest({ ...base, origin: "https://shop.example" })).toBe(true);
  });
  it("다른 Origin·null Origin 은 거절", () => {
    expect(isAllowedApiRequest({ ...base, origin: "https://evil.example" })).toBe(false);
    expect(isAllowedApiRequest({ ...base, origin: "null" })).toBe(false);
    expect(isAllowedApiRequest({ ...base, origin: "https://shop.example.evil.com" })).toBe(false);
  });
  it("Origin 이 없으면 Referer 로 본다", () => {
    expect(isAllowedApiRequest({ ...base, referer: "http://localhost:3000/dashboard" })).toBe(true);
    expect(isAllowedApiRequest({ ...base, referer: "https://evil.example/x" })).toBe(false);
  });
  it("Sec-Fetch-Site 가 cross-site/same-site 면 거절", () => {
    expect(
      isAllowedApiRequest({ ...base, origin: "http://localhost:3000", secFetchSite: "cross-site" }),
    ).toBe(false);
    expect(
      isAllowedApiRequest({ ...base, origin: "http://localhost:3000", secFetchSite: "same-site" }),
    ).toBe(false);
    expect(
      isAllowedApiRequest({
        ...base,
        origin: "http://localhost:3000",
        secFetchSite: "same-origin",
      }),
    ).toBe(true);
  });
  it("두 헤더가 모두 없으면(서버끼리 호출) 통과 — 각 API 가 로그인·비밀값으로 확인", () => {
    expect(isAllowedApiRequest(base)).toBe(true);
  });
  it("예약 작업(/api/cron)은 Origin 확인을 하지 않는다", () => {
    expect(isCsrfExempt("/api/cron/billing")).toBe(true);
    expect(
      isAllowedApiRequest({
        ...base,
        pathname: "/api/cron/billing",
        origin: "https://evil.example",
      }),
    ).toBe(true);
    expect(isCsrfExempt("/api/cronx")).toBe(false);
    expect(isCsrfExempt("/api/shop")).toBe(false);
  });
});
