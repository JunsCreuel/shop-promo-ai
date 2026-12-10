import { expect, request as playwrightRequest, test } from "@playwright/test";
import {
  AUTH_EMULATOR,
  API_KEY,
  PROJECT_ID,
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
  const res = await ctx.post(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    data: { email, password: STRONG_PASSWORD, returnSecureToken: true },
  });
  expect(res.ok()).toBe(true);
  const { idToken } = (await res.json()) as { idToken: string };
  const session = await ctx.post("/api/auth/session", { data: { idToken, consents: { terms: true, privacy: true, marketing: false } } });
  test.skip(session.status() === 403, "REQUIRE_SIGNUP_CONSENT 가 켜져 있어 새 계정을 만들 수 없음");
  expect(session.ok(), await session.text()).toBe(true);
}

test("우리 가입 화면을 거치지 않고 Firebase 에 직접 만든 계정은 세션을 받을 수 없다", async ({ request, baseURL }) => {
  const email = uniqueEmail("direct");
  const res = await request.post(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    data: { email, password: STRONG_PASSWORD, returnSecureToken: true },
  });
  expect(res.ok()).toBe(true);
  const { idToken } = (await res.json()) as { idToken: string };
  const session = await request.post("/api/auth/session", { headers: originHeader(baseURL), data: { idToken } });
  // 에뮬레이터에서는 다른 모듈의 테스트가 이렇게 계정을 만들어 쓰므로, 서버가 REQUIRE_SIGNUP_CONSENT=true 일 때만 막는다.
  test.skip(session.status() === 200, "에뮬레이터 완화 모드 (REQUIRE_SIGNUP_CONSENT 가 꺼져 있음)");
  expect(session.status()).toBe(403);
});

test("모든 기기에서 로그아웃하면 복사해 둔 쿠키도 못 쓴다", async ({ baseURL }) => {
  const email = uniqueEmail("all");
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: originHeader(baseURL) });
  await freshSession(ctx, email);
  const state = await ctx.storageState();
  // Firebase 의 취소 시각은 초 단위라서, 같은 초에 만든 세션은 취소 대상이 아니다 → 1초 넘게 기다린다
  await new Promise((r) => setTimeout(r, 1100));
  const res = await ctx.delete("/api/auth/sessions");
  expect(res.ok()).toBe(true);
  const copied = await playwrightRequest.newContext({ baseURL, storageState: state });
  expect((await copied.get("/api/auth/account/export")).status()).toBe(401);
  await ctx.dispose();
  await copied.dispose();
});

test("내 데이터 내려받기: 본인 것만, 매니저 메모·결제 키는 빼고", async ({ baseURL }) => {
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: originHeader(baseURL) });
  const signedIn = await emulatorSignIn(ctx, "owner3@example.com");
  expect((await ctx.post("/api/auth/session", { data: { idToken: signedIn!.idToken } })).ok()).toBe(true);
  const res = await ctx.get("/api/auth/account/export");
  expect(res.ok()).toBe(true);
  expect(res.headers()["content-disposition"]).toContain("attachment");
  expect(res.headers()["cache-control"]).toContain("no-store");
  const text = await res.text();
  const data = JSON.parse(text);
  expect(data.account.email).toBe("owner3@example.com");
  expect(data.shop.id).toBe("premium-shop");
  for (const secret of ["managerMemo", "billingKeyRef", "customerKey", "pgPaymentId", "managerUid\":\"seed", "password"]) {
    expect(text, secret).not.toContain(secret);
  }
  await ctx.dispose();
});

test("회원 탈퇴: 확인 문구가 맞아야 하고, 가게·계정이 지워진다", async ({ baseURL }) => {
  const email = uniqueEmail("delete");
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: originHeader(baseURL) });
  await freshSession(ctx, email);
  const slug = `mods-del-${Date.now().toString(36)}`;
  const shop = await ctx.post("/api/shop", {
    data: { name: "모듈S 탈퇴 가게", category: "피부관리실", region: { city: "서울", district: "강남구", neighborhood: "역삼동" }, slug },
  });
  expect(shop.ok(), await shop.text()).toBe(true);
  const { shopId } = (await shop.json()) as { shopId: string };

  expect((await ctx.delete("/api/auth/account", { data: { confirmText: "네" } })).status()).toBe(400);

  const del = await ctx.delete("/api/auth/account", { data: { confirmText: "탈퇴합니다" } });
  expect(del.ok(), await del.text()).toBe(true);

  // 로그인 계정이 없다
  expect(await emulatorSignIn(ctx, email, STRONG_PASSWORD)).toBeNull();
  // 가게 문서가 없다 (에뮬레이터 관리자 권한으로 확인)
  const shopDoc = await ctx.get(
    `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}/v1/projects/${PROJECT_ID}/databases/(default)/documents/shops/${shopId}`,
    { headers: { Authorization: "Bearer owner" } },
  );
  expect(shopDoc.status()).toBe(404);
  const slugDoc = await ctx.get(
    `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}/v1/projects/${PROJECT_ID}/databases/(default)/documents/slugs/${slug}`,
    { headers: { Authorization: "Bearer owner" } },
  );
  expect(slugDoc.status()).toBe(404);
  // 쿠키도 지워졌다
  expect((await ctx.get("/api/auth/account/export")).status()).toBe(401);
  await ctx.dispose();
});
