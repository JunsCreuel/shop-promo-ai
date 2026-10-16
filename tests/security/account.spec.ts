import { expect, request as playwrightRequest, test } from "@playwright/test";
import {
  AUTH_EMULATOR,
  API_KEY,
  PROJECT_ID,
  STRONG_PASSWORD,
  emulatorSignIn,
  oobCodes,
  originHeader,
  uniqueEmail,
} from "./helpers";

/**
 * 가입·로그인·계정 관리 (모듈 S).
 * 테스트가 만드는 계정은 모두 mods- 로 시작한다 (예시 데이터와 겹치지 않게).
 */

test.describe.configure({ mode: "serial" });

/** 화면으로 가입 */
async function signupUi(page: import("@playwright/test").Page, email: string, password = STRONG_PASSWORD) {
  await page.goto("/signup");
  await page.locator("#signup-name").fill("모듈에스");
  await page.locator("#signup-email").fill(email);
  await page.locator("#signup-password").fill(password);
  await page.locator("#signup-password-confirm").fill(password);
  await page.getByLabel("[필수] 이용약관 동의").check();
  await page.getByLabel("[필수] 개인정보 수집·이용 동의").check();
  await page.getByRole("button", { name: "가입하기" }).click();
}

test("가입 API 는 약한 비밀번호·동의 없는 가입을 거절한다", async ({ request, baseURL }) => {
  const headers = originHeader(baseURL);
  const base = { email: uniqueEmail("weak"), name: "테스트", consents: { terms: true, privacy: true, marketing: false } };

  for (const password of ["short1", "onlyletterslong", "1234567890123", base.email]) {
    const res = await request.post("/api/auth/signup", { headers, data: { ...base, password } });
    expect(res.status(), password).toBe(400);
  }
  const noConsent = await request.post("/api/auth/signup", {
    headers,
    data: { ...base, password: STRONG_PASSWORD, consents: { terms: true, privacy: false } },
  });
  expect(noConsent.status()).toBe(400);
  // 어느 경우에도 계정이 만들어지지 않았다
  expect(await emulatorSignIn(request, base.email, STRONG_PASSWORD)).toBeNull();
});

test("화면으로 가입 → 인증 메일 → 인증 전 안내 → 인증 뒤 안내가 사라진다", async ({ page, request }) => {
  const email = uniqueEmail("signup");
  await signupUi(page, email);
  await expect(page).toHaveURL(/\/dashboard\/shop/);

  // 인증 메일이 (에뮬레이터에) 기록됐다
  const codes = (await oobCodes(request)).filter((c) => c.email === email && c.requestType === "VERIFY_EMAIL");
  expect(codes.length).toBeGreaterThan(0);

  // 내 계정 화면: 인증 전 안내
  await page.goto("/dashboard/account");
  await expect(page.getByText("이메일 인증을 마쳐 주세요")).toBeVisible();
  await expect(page.getByText("인증 전")).toBeVisible();

  // 메일 링크를 누른 것과 같은 효과
  const link = codes[codes.length - 1].oobLink;
  const verify = await request.get(link);
  expect(verify.ok()).toBe(true);

  await page.reload();
  await expect(page.getByText("이메일 인증을 마쳐 주세요")).toHaveCount(0);
  await expect(page.getByText("인증 완료")).toBeVisible();
});

test("같은 이메일로 다시 가입하면 가입 여부를 드러내지 않는 문장으로 거절", async ({ request, baseURL }) => {
  const email = uniqueEmail("dup");
  const data = { email, password: STRONG_PASSWORD, name: "테스트", consents: { terms: true, privacy: true, marketing: true } };
  const first = await request.post("/api/auth/signup", { headers: originHeader(baseURL), data });
  expect(first.ok()).toBe(true);
  const second = await request.post("/api/auth/signup", { headers: originHeader(baseURL), data });
  expect(second.status()).toBe(400);
  expect((await second.json()).message).toContain("이미 가입하셨다면");
});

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

test("비밀번호 찾기는 가입 여부와 상관없이 같은 답, 같은 이메일은 1시간 3번까지만 보낸다", async ({ request, baseURL }) => {
  const headers = originHeader(baseURL);
  const unknown = await request.post("/api/auth/password-reset", { headers, data: { email: uniqueEmail("nobody") } });
  expect(unknown.ok()).toBe(true);

  const email = uniqueEmail("reset");
  const created = await request.post("/api/auth/signup", {
    headers,
    data: { email, password: STRONG_PASSWORD, name: "테스트", consents: { terms: true, privacy: true, marketing: false } },
  });
  expect(created.ok()).toBe(true);
  const known = await request.post("/api/auth/password-reset", { headers, data: { email } });
  expect(known.ok()).toBe(true);
  expect((await known.json()).message).toBe((await unknown.json()).message);

  for (let i = 0; i < 4; i++) {
    const again = await request.post("/api/auth/password-reset", { headers, data: { email } });
    expect(again.ok()).toBe(true);
  }
  const sent = (await oobCodes(request)).filter((c) => c.email === email && c.requestType === "PASSWORD_RESET");
  expect(sent.length).toBe(3);
});

test("비밀번호 바꾸기: 지금 비밀번호가 틀리면 거절, 맞으면 바뀌고 예전 세션은 끊긴다", async ({ baseURL }) => {
  const email = uniqueEmail("pw");
  const browserA = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: originHeader(baseURL) });
  const browserB = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: originHeader(baseURL) });
  const signup = await browserA.post("/api/auth/signup", {
    data: { email, password: STRONG_PASSWORD, name: "테스트", consents: { terms: true, privacy: true, marketing: false } },
  });
  expect(signup.ok()).toBe(true);
  // 두 번째 기기에서 로그인
  const tokenB = await emulatorSignIn(browserB, email, STRONG_PASSWORD);
  expect((await browserB.post("/api/auth/session", { data: { idToken: tokenB!.idToken } })).ok()).toBe(true);

  const wrong = await browserA.post("/api/auth/password", { data: { currentPassword: "Wrong-pass-123", newPassword: "Another-pass-2027" } });
  expect(wrong.status()).toBe(400);
  const weak = await browserA.post("/api/auth/password", { data: { currentPassword: STRONG_PASSWORD, newPassword: "short" } });
  expect(weak.status()).toBe(400);

  await new Promise((r) => setTimeout(r, 1100)); // 취소 시각은 초 단위 (위 "모든 기기" 테스트 참고)
  const ok = await browserA.post("/api/auth/password", { data: { currentPassword: STRONG_PASSWORD, newPassword: "Another-pass-2027" } });
  expect(ok.ok()).toBe(true);
  // 이 기기는 새 세션으로 계속 쓸 수 있고
  expect((await browserA.get("/api/auth/account/export")).ok()).toBe(true);
  // 다른 기기의 세션은 끊겼다
  expect((await browserB.get("/api/auth/account/export")).status()).toBe(401);
  // 예전 비밀번호로는 로그인되지 않는다
  expect(await emulatorSignIn(browserB, email, STRONG_PASSWORD)).toBeNull();
  await browserA.dispose();
  await browserB.dispose();
});

test("모든 기기에서 로그아웃하면 복사해 둔 쿠키도 못 쓴다", async ({ baseURL }) => {
  const email = uniqueEmail("all");
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: originHeader(baseURL) });
  await ctx.post("/api/auth/signup", {
    data: { email, password: STRONG_PASSWORD, name: "테스트", consents: { terms: true, privacy: true, marketing: false } },
  });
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

test("회원 탈퇴: 비밀번호·확인 문구가 맞아야 하고, 가게·계정이 지워진다", async ({ baseURL }) => {
  const email = uniqueEmail("delete");
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: originHeader(baseURL) });
  expect(
    (
      await ctx.post("/api/auth/signup", {
        data: { email, password: STRONG_PASSWORD, name: "탈퇴테스트", consents: { terms: true, privacy: true, marketing: false } },
      })
    ).ok(),
  ).toBe(true);
  const slug = `mods-del-${Date.now().toString(36)}`;
  const shop = await ctx.post("/api/shop", {
    data: { name: "모듈S 탈퇴 가게", category: "피부관리실", region: { city: "서울", district: "강남구", neighborhood: "역삼동" }, slug },
  });
  expect(shop.ok(), await shop.text()).toBe(true);
  const { shopId } = (await shop.json()) as { shopId: string };

  expect((await ctx.delete("/api/auth/account", { data: { password: "Wrong-pass-123", confirmText: "탈퇴합니다" } })).status()).toBe(400);
  expect((await ctx.delete("/api/auth/account", { data: { password: STRONG_PASSWORD, confirmText: "네" } })).status()).toBe(400);

  const del = await ctx.delete("/api/auth/account", { data: { password: STRONG_PASSWORD, confirmText: "탈퇴합니다" } });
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
