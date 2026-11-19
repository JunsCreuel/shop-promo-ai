import { expect, request as playwrightRequest, test } from "@playwright/test";

/**
 * 보안 헤더와 CSRF(다른 사이트에서 몰래 보낸 요청) 막기 — src/proxy.ts, next.config.ts
 */

test("화면 응답에 보안 헤더가 붙는다 (로그인 화면은 nonce 방식 CSP)", async ({ request }) => {
  const res = await request.get("/login");
  const h = res.headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["permissions-policy"]).toContain("camera=()");
  expect(h["x-powered-by"]).toBeUndefined();
  const csp = h["content-security-policy"];
  expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  // 결제를 열기 전에는 토스 주소를 넣지 않는다 (2026-11-19 기술 스택 단서 줄이기)
  expect(csp).not.toContain("tosspayments");
  expect(csp).toContain("https://identitytoolkit.googleapis.com");

  // nonce 는 요청마다 달라야 한다
  const again = (await request.get("/login")).headers()["content-security-policy"];
  expect(again).not.toBe(csp);
});

test("미리 그려 두는 화면(/, 약관)도 CSP 가 있다", async ({ request }) => {
  for (const path of ["/", "/privacy", "/terms"]) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const csp = res.headers()["content-security-policy"];
    expect(csp, path).toContain("frame-ancestors 'none'");
    expect(csp, path).not.toContain("'nonce-");
  }
});

test("API 응답에도 nosniff·CSP 가 붙는다", async ({ request }) => {
  const res = await request.get("/api/ai/quota?shopId=example-shop");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res.headers()["content-security-policy"]).toContain("default-src 'none'");
});

test("다른 사이트 Origin·Referer·Sec-Fetch-Site 로 보낸 상태 변경 요청은 403", async ({ baseURL }) => {
  const ctx = await playwrightRequest.newContext({ baseURL });
  const json = { "Content-Type": "application/json" };
  const cases: Array<{ name: string; headers: Record<string, string> }> = [
    { name: "Origin", headers: { ...json, Origin: "https://evil.example" } },
    { name: "Origin null", headers: { ...json, Origin: "null" } },
    { name: "Referer", headers: { ...json, Referer: "https://evil.example/page" } },
    { name: "Sec-Fetch-Site", headers: { ...json, "Sec-Fetch-Site": "cross-site" } },
  ];
  for (const c of cases) {
    for (const url of ["/api/shop", "/api/ai/landing", "/api/auth/session", "/api/auth/signup"]) {
      const res = await ctx.post(url, { headers: c.headers, data: {} });
      expect(res.status(), `${c.name} ${url}`).toBe(403);
    }
    const del = await ctx.delete("/api/auth/session", { headers: c.headers });
    expect(del.status(), `${c.name} DELETE session`).toBe(403);
  }
  // 같은 사이트면 통과 (로그인이 없어서 401)
  const same = await ctx.post("/api/shop", { headers: { ...json, Origin: new URL(baseURL!).origin }, data: {} });
  expect(same.status()).toBe(401);
  // 예약 작업은 CRON_SECRET 으로 따로 확인하므로 Origin 검사에서 빠진다 (비밀값이 없으면 401)
  const cron = await ctx.post("/api/cron/billing", { headers: { Origin: "https://evil.example" } });
  expect(cron.status()).toBe(401);
  await ctx.dispose();
});

test("로그인 화면 ?next= 로 다른 사이트로 보낼 수 없다", async ({ request }) => {
  const res = await request.get("/login?next=//evil.example");
  expect(res.status()).toBe(200);
  expect(await res.text()).not.toContain("evil.example\"");
});
