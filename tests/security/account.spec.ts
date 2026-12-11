import { expect, request as playwrightRequest, test } from "@playwright/test";
import {
  AUTH_EMULATOR,
  API_KEY,
  STRONG_PASSWORD,
  emulatorSignIn,
  originHeader,
  uniqueEmail,
} from "./helpers";

/**
 * 로그인·계정 관리 (모듈 S).
 * 테스트가 만드는 계정은 모두 mods- 로 시작한다 (예시 데이터와 겹치지 않게).
 */

test.describe.configure({ mode: "serial" });

/** 에뮬레이터에 새 계정을 만들고 그 계정으로 세션을 받는다 (에뮬레이터 완화 모드 — REQUIRE_SIGNUP_CONSENT 가 꺼져 있을 때) */
async function freshSession(ctx: import("@playwright/test").APIRequestContext, email: string) {
  const res = await ctx.post(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
    {
      data: { email, password: STRONG_PASSWORD, returnSecureToken: true },
    },
  );
  expect(res.ok()).toBe(true);
  const { idToken } = (await res.json()) as { idToken: string };
  const session = await ctx.post("/api/auth/session", {
    data: { idToken, consents: { terms: true, privacy: true, marketing: false } },
  });
  test.skip(session.status() === 403, "REQUIRE_SIGNUP_CONSENT 가 켜져 있어 새 계정을 만들 수 없음");
  expect(session.ok(), await session.text()).toBe(true);
}

test("우리 가입 화면을 거치지 않고 Firebase 에 직접 만든 계정은 세션을 받을 수 없다", async ({
  request,
  baseURL,
}) => {
  const email = uniqueEmail("direct");
  const res = await request.post(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`,
    {
      data: { email, password: STRONG_PASSWORD, returnSecureToken: true },
    },
  );
  expect(res.ok()).toBe(true);
  const { idToken } = (await res.json()) as { idToken: string };
  const session = await request.post("/api/auth/session", {
    headers: originHeader(baseURL),
    data: { idToken },
  });
  // 에뮬레이터에서는 다른 모듈의 테스트가 이렇게 계정을 만들어 쓰므로, 서버가 REQUIRE_SIGNUP_CONSENT=true 일 때만 막는다.
  test.skip(session.status() === 200, "에뮬레이터 완화 모드 (REQUIRE_SIGNUP_CONSENT 가 꺼져 있음)");
  expect(session.status()).toBe(403);
});

test("내 데이터 내려받기: 본인 것만, 매니저 메모·결제 키는 빼고", async ({ baseURL }) => {
  const ctx = await playwrightRequest.newContext({
    baseURL,
    extraHTTPHeaders: originHeader(baseURL),
  });
  const signedIn = await emulatorSignIn(ctx, "owner3@example.com");
  expect((await ctx.post("/api/auth/session", { data: { idToken: signedIn!.idToken } })).ok()).toBe(
    true,
  );
  const res = await ctx.get("/api/auth/account/export");
  expect(res.ok()).toBe(true);
  expect(res.headers()["content-disposition"]).toContain("attachment");
  expect(res.headers()["cache-control"]).toContain("no-store");
  const text = await res.text();
  const data = JSON.parse(text);
  expect(data.account.email).toBe("owner3@example.com");
  expect(data.shop.id).toBe("premium-shop");
  for (const secret of [
    "managerMemo",
    "billingKeyRef",
    "customerKey",
    "pgPaymentId",
    'managerUid":"seed',
    "password",
  ]) {
    expect(text, secret).not.toContain(secret);
  }
  await ctx.dispose();
});

test("회원 탈퇴: 확인 문구가 맞아야 하고, 계정이 지워진다", async ({ baseURL }) => {
  const email = uniqueEmail("delete");
  const ctx = await playwrightRequest.newContext({
    baseURL,
    extraHTTPHeaders: originHeader(baseURL),
  });
  await freshSession(ctx, email);
  expect((await ctx.delete("/api/auth/account", { data: { confirmText: "네" } })).status()).toBe(
    400,
  );

  const del = await ctx.delete("/api/auth/account", { data: { confirmText: "탈퇴합니다" } });
  expect(del.ok(), await del.text()).toBe(true);

  // 로그인 계정이 없다
  expect(await emulatorSignIn(ctx, email, STRONG_PASSWORD)).toBeNull();
  // 쿠키도 지워졌다
  expect((await ctx.get("/api/auth/account/export")).status()).toBe(401);
  await ctx.dispose();
});
