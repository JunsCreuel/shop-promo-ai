import { describe, expect, it } from "vitest";
import { buildCsp, isPrerenderedPath, staticSecurityHeaders } from "./csp";

describe("buildCsp", () => {
  it("nonce 가 있으면 strict-dynamic, unsafe-inline 없음", () => {
    const csp = buildCsp({ nonce: "abc", isDev: false, useEmulators: false });
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toContain("127.0.0.1");
  });
  it("개발 중에만 unsafe-eval, 에뮬레이터 주소", () => {
    const csp = buildCsp({ nonce: "abc", isDev: true, useEmulators: true });
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("http://127.0.0.1:9099");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });
  it("Firebase Auth 주소는 허용, 결제를 열기 전에는 토스 주소를 넣지 않는다 (2026-11-19 기술 스택 단서 줄이기)", () => {
    const csp = buildCsp({ nonce: null, isDev: false, useEmulators: false });
    expect(csp).toContain("https://identitytoolkit.googleapis.com");
    expect(csp).toContain("https://securetoken.googleapis.com");
    expect(csp).not.toContain("tosspayments");
    expect(csp).not.toContain("toss.im");
    expect(staticSecurityHeaders(true).find((h) => h.key === "Permissions-Policy")?.value).not.toContain("tosspayments");
  });
  it("결제를 열면 토스 주소를 다시 허용", () => {
    const csp = buildCsp({ nonce: null, isDev: false, useEmulators: false, payments: true });
    expect(csp).toContain("https://js.tosspayments.com");
    expect(csp).toContain("https://static.toss.im");
  });
  /**
   * P-005 (2026-11-25 서비스기획팀 재현): 블로그 사진 "다운로드"가 파일을 하나도 못 받음 — 화면이 그림(data: URL)을 fetch 로 파일로 바꾸는데
   * connect-src 에 data: 가 없어 막힘 (실제 사이트 콘솔 "Connecting to 'data:image/…' violates … connect-src", blob: 도 같음).
   * 페이지 안에 이미 있는 그림이라 밖으로 나가는 주소가 늘지 않는다. 다른 바깥 주소는 여전히 막는다.
   */
  it("페이지 안 그림(data:·blob:)은 fetch 로 읽을 수 있다", () => {
    const csp = buildCsp({ nonce: "abc", isDev: false, useEmulators: false });
    const connect = csp.split(";").map((s) => s.trim()).find((s) => s.startsWith("connect-src")) ?? "";
    expect(connect.split(/\s+/)).toEqual(expect.arrayContaining(["data:", "blob:"]));
    expect(connect).not.toContain("*.fal.media");
    expect(connect).not.toMatch(/(^|\s)(https:|\*)(\s|$)/);
  });
});

describe("staticSecurityHeaders", () => {
  it("HSTS 는 운영에서만", () => {
    expect(staticSecurityHeaders(true).some((h) => h.key === "Strict-Transport-Security")).toBe(true);
    expect(staticSecurityHeaders(false).some((h) => h.key === "Strict-Transport-Security")).toBe(false);
  });
  it("nosniff, Referrer-Policy", () => {
    const headers = Object.fromEntries(staticSecurityHeaders(false).map((h) => [h.key, h.value]));
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });
});

describe("isPrerenderedPath", () => {
  it("소개·약관·손님 페이지만", () => {
    expect(isPrerenderedPath("/")).toBe(true);
    expect(isPrerenderedPath("/s/example-skin")).toBe(true);
    expect(isPrerenderedPath("/privacy")).toBe(true);
    expect(isPrerenderedPath("/dashboard")).toBe(false);
    expect(isPrerenderedPath("/login")).toBe(false);
  });
  it("요금제·자주 묻는 질문(미리 그려 두는 공개 화면)도 포함, 비슷한 이름은 아님 (2026-11-17)", () => {
    expect(isPrerenderedPath("/pricing")).toBe(true);
    expect(isPrerenderedPath("/help")).toBe(true);
    expect(isPrerenderedPath("/help/how-to-make")).toBe(true);
    expect(isPrerenderedPath("/helpdesk")).toBe(false);
    expect(isPrerenderedPath("/create")).toBe(false);
  });
});
