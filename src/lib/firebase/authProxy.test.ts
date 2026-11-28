import type { NextConfig } from "next";
import { afterEach, describe, expect, it } from "vitest";
import { config } from "@/proxy";

// next.config 는 타입 없이 불러온다 (2026-11-28 빌드 009~011 실패): App Hosting 은 빌드 때 next.config 를 자기 것으로 바꿔 끼워
// `import nextConfig from "../../../next.config"` 가 next build 타입 검사에서 "no default export" 로 깨졌다. 로컬 tsc 는 통과해서 못 잡았음.
const nextConfig = ((await import("../../../next.config")) as unknown as { default: NextConfig }).default;

/**
 * P-015 (2026-11-28 팀장 결정): 구글 로그인 처리 화면을 우리 주소 /__/auth/* 로 프록시할 때 함정 둘.
 * ① 우리 proxy.ts 가 그 화면에 CSP(요청마다 다른 nonce)를 덮어쓰면 Firebase 의 nonce="firebase-auth-helper" 스크립트가 막힌다
 * ② 모든 응답의 X-Frame-Options: DENY 가 SDK 가 우리 화면에 넣는 /__/auth/iframe 을 막는다
 */
describe("proxy.ts 는 /__/auth 를 건드리지 않는다", () => {
  const page = new RegExp(`^${config.matcher[1]}$`);
  it("로그인 처리 화면·iframe 은 건너뜀, 우리 화면은 그대로", () => {
    for (const p of ["/__/auth/handler", "/__/auth/iframe", "/__/auth/handler.js"]) expect(page.test(p), p).toBe(false);
    for (const p of ["/", "/login", "/create", "/designs"]) expect(page.test(p), p).toBe(true);
  });
});

describe("next.config — /__/auth 프록시와 화면 넣기", () => {
  const saved = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  afterEach(() => {
    if (saved === undefined) delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    else process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = saved;
  });

  it("/__/auth/* 는 같은 주소 안에서만 넣기 허용 (모든 응답의 DENY 뒤에 와서 덮음)", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.findIndex((r) => r.source === "/:path*");
    const auth = rules.findIndex((r) => r.source === "/__/auth/:path*");
    expect(all).toBeGreaterThanOrEqual(0);
    expect(auth).toBeGreaterThan(all);
    expect(rules[auth].headers).toContainEqual({ key: "X-Frame-Options", value: "SAMEORIGIN" });
  });

  it("프로젝트 id 로 /__/auth/* → firebaseapp.com 투명 프록시 (302 아님)", async () => {
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "demo-project-123";
    const rw = await nextConfig.rewrites!();
    expect(rw).toEqual([{ source: "/__/auth/:path*", destination: "https://demo-project-123.firebaseapp.com/__/auth/:path*" }]);
  });
});
