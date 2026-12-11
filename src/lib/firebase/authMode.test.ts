import { describe, expect, it } from "vitest";
import { GOOGLE_AUTH_PARAMS, googleAuthMode } from "./authMode";

describe("구글 계정 고르기 (2026-12-01 대표: 자동 로그인으로 다른 계정을 못 고름)", () => {
  it("늘 계정 고르기 화면을 띄운다", () => {
    expect(GOOGLE_AUTH_PARAMS).toEqual({ prompt: "select_account" });
  });
});
import { authProxyDestination } from "./authProxyRules";

/** P-015 (2026-11-28 팀장 결정): 한 탭 리디렉트는 authDomain 이 우리 주소일 때만 — 콘솔을 바꾸기 전에는 예전 팝업 그대로 */
describe("구글 로그인 방식", () => {
  it("authDomain 이 지금 사이트 주소면 리디렉트 (대소문자·공백 무시, 포트 포함 비교)", () => {
    expect(googleAuthMode("promo.example.test", "promo.example.test")).toBe("redirect");
    expect(googleAuthMode(" Promo.Example.test ", "promo.example.test")).toBe("redirect");
    expect(googleAuthMode("localhost:3000", "localhost:3000")).toBe("redirect");
  });
  it("authDomain 이 firebaseapp.com 이거나 없으면 팝업 (지금 운영)", () => {
    expect(googleAuthMode("demo-project.firebaseapp.com", "promo.example.test")).toBe("popup");
    expect(googleAuthMode(undefined, "promo.example.test")).toBe("popup");
    expect(googleAuthMode("", "promo.example.test")).toBe("popup");
    expect(googleAuthMode("promo.example.test", "promo.example.test:3000")).toBe("popup");
  });
});

describe("/__/auth 프록시 목적지", () => {
  it("프로젝트 id 로 firebaseapp.com 처리 화면을 가리킨다", () => {
    expect(authProxyDestination("demo-project-123")).toBe(
      "https://demo-project-123.firebaseapp.com/__/auth/:path*",
    );
  });
  it("비었거나 이상한 값이면 프록시를 만들지 않는다", () => {
    for (const v of [undefined, null, "", "a", "evil.com/x", "UPPER", "-bad-", "x".repeat(60)])
      expect(authProxyDestination(v), String(v)).toBeNull();
  });
});
