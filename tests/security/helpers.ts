import { expect, type APIRequestContext, type Page } from "@playwright/test";

/** 보안 테스트 공용 도우미 */

export const PASSWORD = "password123";
export const PROJECT_ID = "demo-shop-promo";
export const AUTH_EMULATOR = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099"}`;
export const FIRESTORE_EMULATOR = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}`;
export const STORAGE_EMULATOR = `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? "127.0.0.1:9199"}`;
export const API_KEY = "demo-api-key";

/** 화면으로 로그인 */
export async function loginUi(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(password);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/(dashboard|admin)/);
}

/** 같은 사이트에서 보낸 것처럼 Origin 을 붙인다 */
export function originHeader(baseURL: string | undefined) {
  return { Origin: new URL(baseURL ?? "http://localhost:3000").origin };
}

/** 에뮬레이터로 로그인해서 ID 토큰을 받는다 */
export async function emulatorSignIn(
  request: APIRequestContext,
  email: string,
  password = PASSWORD,
) {
  const res = await request.post(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    {
      data: { email, password, returnSecureToken: true },
    },
  );
  return res.ok() ? ((await res.json()) as { idToken: string; localId: string }) : null;
}

/** 에뮬레이터가 보낸(것으로 기록한) 메일 링크 목록 */
export async function oobCodes(request: APIRequestContext) {
  const res = await request.get(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/oobCodes`);
  expect(res.ok()).toBe(true);
  return (
    (await res.json()) as {
      oobCodes: Array<{ email: string; requestType: string; oobLink: string; oobCode: string }>;
    }
  ).oobCodes;
}

/** 테스트마다 겹치지 않는 이메일 (모듈 S 표시: mods-) */
export function uniqueEmail(tag: string) {
  return `mods-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

/** 테스트용 강한 비밀번호 */
export const STRONG_PASSWORD = "Secure-pass-2026";
