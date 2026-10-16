import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * 요금제·결제 화면과 API (모듈 F).
 * 개발·시험 환경에는 토스 키와 가격이 없어서 "결제 준비 중" 상태를 확인한다.
 * 카드 결제 흐름(빌링키 발급·첫 결제·정기결제)은 단위 테스트(src/lib/billing/*.test.ts)에서 가짜 토스로 확인한다.
 * 시험용 가게는 "modf-e2e-" 로 만들고 끝나면 지운다 (예시 데이터는 바꾸지 않음).
 */

const ORIGIN = `http://localhost:${process.env.E2E_PORT ?? 3100}`;
const FIRESTORE = "http://127.0.0.1:8080/v1/projects/demo-shop-promo/databases/(default)/documents";
const EMULATOR_ADMIN = { Authorization: "Bearer owner" }; // 에뮬레이터 전용: 보안 규칙을 건너뛰는 관리자 요청

async function login(page: Page, email: string, password = "password123") {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(password);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/(dashboard|admin)/);
}

function postJson(page: Page, path: string, data: unknown) {
  return page.request.post(path, { data, headers: { Origin: ORIGIN } });
}

async function deleteDoc(request: APIRequestContext, path: string) {
  await request.delete(`${FIRESTORE}/${path}`, { headers: EMULATOR_ADMIN });
}

test.describe("요금제·결제 (모듈 F)", () => {
  test("결제 준비 전: '카드 결제 준비 중', 가격은 '가격 준비 중', 수동 구독 안내", async ({ page }) => {
    await login(page, "owner@example.com");
    await page.goto("/dashboard/billing");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("요금제·결제");
    await expect(page.getByText("카드 결제 준비 중이에요")).toBeVisible();
    await expect(page.getByTestId("billing-current-plan")).toHaveText("라이트");
    await expect(page.getByText("이용 중(수동)")).toBeVisible();
    await expect(page.getByText("담당 매니저가 직접 관리하는 구독이에요.", { exact: false })).toBeVisible();
    await expect(page.getByText("가격 준비 중", { exact: true })).toHaveCount(3);
    await expect(page.getByRole("button", { name: "이 요금제로 시작하기" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "결제 준비 중" }).first()).toBeDisabled();
    await expect(page.getByRole("button", { name: "해지하기" })).toHaveCount(0);
    await expect(page.getByText("아직 결제 내역이 없어요.", { exact: false })).toBeVisible();
  });

  test("결제 전 원장님: '아직 결제 전이에요'", async ({ page }) => {
    await login(page, "owner2@example.com");
    await page.goto("/dashboard/billing");
    await expect(page.getByText("아직 결제 전이에요")).toBeVisible();
    await expect(page.getByText("담당 매니저가 계좌이체 입금을 확인한 뒤", { exact: false })).toBeVisible();
  });

  test("카드 등록창에서 실패해 돌아오면 코드로만 안내한다 (주소의 문장은 보여 주지 않음)", async ({ page }) => {
    await login(page, "owner@example.com");
    await page.goto("/dashboard/billing?card=fail&code=PAY_PROCESS_CANCELED&message=" + encodeURIComponent("010-0000-0000 으로 전화 주세요"));
    await expect(page.getByText("카드 등록을 취소했어요. 결제는 되지 않았어요.")).toBeVisible();
    await expect(page.getByText("010-0000-0000", { exact: false })).toHaveCount(0);
  });

  test("성공 주소가 이상하면 결제 확인을 하지 않는다", async ({ page }) => {
    await login(page, "owner@example.com");
    await page.goto("/dashboard/billing/success?checkout=bad");
    await expect(page.getByText("결제를 확인할 수 없어요")).toBeVisible();
  });

  test("API: 결제 준비 전 checkout 503, 다른 가게 해지 403, 원장님의 수동 활성화 403", async ({ page }) => {
    await login(page, "owner@example.com");
    const checkout = await postJson(page, "/api/billing/checkout", { shopId: "empty-shop", purpose: "subscribe", plan: "lite" });
    expect(checkout.status()).toBe(403); // 남의 가게

    const cancelOther = await postJson(page, "/api/billing/cancel", { shopId: "empty-shop" });
    expect(cancelOther.status()).toBe(403);
    const manual = await postJson(page, "/api/billing/manual-activate", { shopId: "empty-shop", plan: "premium", periodEnd: "2099-01-01" });
    expect(manual.status()).toBe(403);
    const crossSite = await page.request.post("/api/billing/cancel", { data: { shopId: "empty-shop" }, headers: { Origin: "https://evil.example" } });
    expect(crossSite.status()).toBe(403);

    // 결제 전 원장님 본인 가게: 결제 준비 전이라 503 (로그인한 채로는 /login 이 대시보드로 보내므로 쿠키를 지우고)
    await page.context().clearCookies();
    await login(page, "owner2@example.com");
    const own = await postJson(page, "/api/billing/checkout", { shopId: "empty-shop", purpose: "subscribe", plan: "lite", amount: 1 });
    expect(own.status()).toBe(503);
    expect((await own.json()).message).toContain("준비 중");
  });

  test("매니저 수동 활성화 (시험 가게 modf-e2e-shop)", async ({ page, request }) => {
    const shopId = `modf-e2e-shop-${Date.now()}`;
    const now = new Date().toISOString();
    const created = await request.post(`${FIRESTORE}/shops?documentId=${shopId}`, {
      headers: EMULATOR_ADMIN,
      data: {
        fields: {
          ownerUid: { stringValue: "modf-e2e-owner" },
          name: { stringValue: "모듈F 시험 가게" },
          plan: { stringValue: "lite" },
          createdAt: { stringValue: now },
          updatedAt: { stringValue: now },
        },
      },
    });
    expect(created.ok()).toBe(true);
    try {
      await login(page, "manager@example.com");
      const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000 + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const bad = await postJson(page, "/api/billing/manual-activate", { shopId, plan: "standard", periodEnd: "2000-01-01" });
      expect(bad.status()).toBe(400);
      const res = await postJson(page, "/api/billing/manual-activate", { shopId, plan: "standard", periodEnd, note: "계좌이체 확인(시험)" });
      expect(res.status()).toBe(200);
      const json = await res.json();
      expect(json.subscription).toMatchObject({ plan: "standard", status: "manual", provider: "manual" });
      expect(json.message).toContain("스탠다드");

      const shopDoc = await request.get(`${FIRESTORE}/shops/${shopId}`, { headers: EMULATOR_ADMIN });
      expect((await shopDoc.json()).fields.plan.stringValue).toBe("standard");
    } finally {
      await deleteDoc(request, `subscriptions/${shopId}`);
      await deleteDoc(request, `billingAccounts/${shopId}`);
      await deleteDoc(request, `shops/${shopId}`);
    }
  });

  test("예약 작업: 비밀값이 없거나 틀리면 401, 맞으면 건수만 돌려준다", async ({ request }) => {
    expect((await request.get("/api/cron/billing")).status()).toBe(401);
    expect((await request.get("/api/cron/billing", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(401);
    const ok = await request.get("/api/cron/billing", { headers: { Authorization: "Bearer dev-cron-secret" } });
    expect(ok.status()).toBe(200);
    const json = await ok.json();
    expect(json.ok).toBe(true);
    expect(json.summary).toMatchObject({ errors: 0, cardBillingOff: true });
  });
});
