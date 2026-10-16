import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * 로그인·권한 (Foundation) 화면 테스트.
 * - MANAGER_EMAILS 는 이메일 인증이 끝난 주소만 매니저가 된다.
 * - 로그아웃하면 복사해 둔 세션 쿠키도 더는 쓸 수 없다.
 * - 매니저의 "대신 수정하기"는 프리미엄 가게만.
 * - AI API 는 준비 중(501)일 때도 AiResult 모양({ ok, reason, message, remaining })으로 답한다.
 *
 * 시험용 매니저 이메일은 playwright.config.ts 의 webServer.env.MANAGER_EMAILS 에 있다.
 */

const AUTH_EMULATOR = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099"}`;
const PROJECT_ID = "demo-shop-promo";
const API_KEY = "demo-api-key";
const PASSWORD = "password123";

async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(password);
  await page.getByRole("button", { name: "로그인" }).click();
}

/** Auth 에뮬레이터에 가입(이미 있으면 로그인)하고 ID 토큰을 받는다. */
async function emulatorIdToken(request: APIRequestContext, email: string): Promise<{ idToken: string; uid: string }> {
  const body = { email, password: PASSWORD, returnSecureToken: true };
  let res = await request.post(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, { data: body });
  if (!res.ok()) {
    res = await request.post(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, { data: body });
  }
  expect(res.ok()).toBe(true);
  const json = (await res.json()) as { idToken: string; localId: string };
  return { idToken: json.idToken, uid: json.localId };
}

/** 에뮬레이터에서 그 계정의 이메일을 "인증됨"으로 바꾼다 (실제로는 인증 메일 링크를 누른 것과 같음). */
async function markEmailVerified(request: APIRequestContext, uid: string) {
  const res = await request.post(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`, {
    headers: { Authorization: "Bearer owner" },
    data: { localId: uid, emailVerified: true },
  });
  expect(res.ok()).toBe(true);
}

test("MANAGER_EMAILS 에 있어도 이메일 인증 전에는 매니저가 아니다", async ({ request }) => {
  const { idToken } = await emulatorIdToken(request, "e2e-unverified-manager@example.com");
  const res = await request.post("/api/auth/session", { data: { idToken } });
  expect(res.ok()).toBe(true);
  const body = await res.json();
  expect(body.role).toBe("owner");
  expect(body.redirectTo).not.toBe("/admin");
});

test("MANAGER_EMAILS 에 있고 이메일 인증이 끝났으면 매니저", async ({ request }) => {
  const email = "e2e-verified-manager@example.com";
  const first = await emulatorIdToken(request, email);
  await markEmailVerified(request, first.uid);
  // 인증 뒤 새로 로그인해야 토큰에 email_verified=true 가 들어간다.
  const { idToken } = await emulatorIdToken(request, email);
  const res = await request.post("/api/auth/session", { data: { idToken } });
  expect(res.ok()).toBe(true);
  expect(await res.json()).toMatchObject({ role: "manager", redirectTo: "/admin" });
});

test("로그아웃하면 복사해 둔 세션 쿠키도 더는 쓸 수 없다", async ({ page }) => {
  await login(page, "owner2@example.com");
  await expect(page).toHaveURL(/\/dashboard$/);
  const copied = (await page.context().cookies()).find((c) => c.name === "__session");
  expect(copied).toBeTruthy();

  const res = await page.request.delete("/api/auth/session");
  expect(res.ok()).toBe(true);

  // 훔쳐 둔 쿠키를 다시 넣어도 로그인 화면으로 간다 (서버에서 세션을 취소했으므로)
  await page.context().addCookies([copied!]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});

test("매니저의 대신 수정하기는 프리미엄 가게만 된다", async ({ page, baseURL }) => {
  await login(page, "manager@example.com");
  await expect(page).toHaveURL(/\/admin$/);

  const lite = await page.request.post("/api/auth/acting-shop", { data: { shopId: "example-shop" } });
  expect(lite.status()).toBe(403);
  expect(await lite.json()).toMatchObject({ ok: false, code: "plan_not_allowed" });

  // 쿠키를 직접 만들어 넣어도 라이트 가게의 대시보드에는 들어갈 수 없다
  await page.context().addCookies([{ name: "acting_shop", value: "example-shop", url: baseURL! }]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/admin$/);

  const premium = await page.request.post("/api/auth/acting-shop", { data: { shopId: "premium-shop" } });
  expect(premium.ok()).toBe(true);
  await page.goto("/dashboard");
  await expect(page.getByTestId("shell-shop-name")).toHaveText("예시 프리미엄 에스테틱");
});

test("AI API 는 준비 중일 때도 AiResult 모양으로 답한다", async ({ request }) => {
  const res = await request.post("/api/ai/landing", { data: { shopId: "example-shop" } });
  expect(res.status()).toBe(501);
  const body = await res.json();
  expect(body).toMatchObject({ ok: false, reason: "not_implemented", remaining: null });
  expect(typeof body.message).toBe("string");
  expect(body).not.toHaveProperty("code");
});

test.describe("로그인 뒤 다른 사이트로 보내는 링크(?next=)는 막는다", () => {
  // 브라우저는 주소 안의 탭(%09)을 지운다. 막지 않으면 "/\t/evil.example" 은 "//evil.example"(다른 사이트)이 된다.
  const evilNext = "/login?next=%2F%09%2Fevil.example";

  test("로그인 화면에서 로그인해도 우리 사이트에 남는다", async ({ page, baseURL }) => {
    await page.goto(evilNext);
    await page.getByLabel("이메일").fill("owner2@example.com");
    await page.getByLabel("비밀번호").fill(PASSWORD);
    await page.getByRole("button", { name: "로그인" }).click();
    await expect(page).toHaveURL(`${baseURL}/dashboard`);
  });

  test("이미 로그인한 상태로 그 링크를 열어도 우리 사이트에 남는다", async ({ page, baseURL }) => {
    await login(page, "owner2@example.com");
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto(evilNext);
    await expect(page).toHaveURL(`${baseURL}/dashboard`);
  });

  test("API 도 위험한 next 는 버리고 원래 갈 곳을 알려 준다", async ({ request }) => {
    const { idToken } = await emulatorIdToken(request, "e2e-next-check@example.com");
    for (const next of ["/\t/evil.example", "/\n/evil.example", "/\t\\evil.example", "/.//evil.example", "//evil.example"]) {
      const res = await request.post("/api/auth/session", { data: { idToken, next } });
      expect(res.ok()).toBe(true);
      expect((await res.json()).redirectTo).toBe("/dashboard/shop");
    }
    const ok = await request.post("/api/auth/session", { data: { idToken, next: "/dashboard/billing" } });
    expect((await ok.json()).redirectTo).toBe("/dashboard/billing");
  });
});

test("다른 사이트에서 몰래 보낸 로그인 요청(로그인 CSRF)은 받지 않는다", async ({ request }) => {
  const { idToken } = await emulatorIdToken(request, "e2e-csrf-check@example.com");

  // 다른 사이트의 form 전송은 JSON 으로 보낼 수 없어서 text/plain 으로 온다 → 415
  const asText = await request.post("/api/auth/session", {
    headers: { "Content-Type": "text/plain" },
    data: JSON.stringify({ idToken }),
  });
  expect(asText.status()).toBe(415);
  expect(asText.headers()["set-cookie"] ?? "").not.toContain("__session");

  // 다른 사이트의 Origin → 403
  const crossSite = await request.post("/api/auth/session", {
    headers: { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" },
    data: { idToken },
  });
  expect(crossSite.status()).toBe(403);
  expect(await crossSite.json()).toMatchObject({ ok: false, code: "forbidden" });
});
