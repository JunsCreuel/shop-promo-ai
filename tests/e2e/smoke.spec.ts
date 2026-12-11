import { expect, test, type Page } from "@playwright/test";

/**
 * 기본 동작 확인 (scripts/seed.ts 의 예시 계정을 쓴다).
 * 다른 모듈도 이 파일처럼 tests/e2e/<모듈>.spec.ts 를 만들어 테스트를 더한다.
 */

async function login(page: Page, email: string, password = "password123") {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(password);
  await page.getByRole("button", { name: "로그인" }).click();
}

test("소개 화면이 열린다", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "가게 정보만 한 번 넣어 주세요",
  );
  await expect(page.getByRole("link", { name: "회원가입" }).first()).toBeVisible();
});

test("로그인하지 않으면 대시보드에서 로그인 화면으로 간다", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
});

test("원장님 로그인 → 대시보드에 가게 이름이 보인다", async ({ page }) => {
  await login(page, "owner@example.com");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("shell-shop-name")).toHaveText("예시 피부관리실");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("박지은 원장님, 안녕하세요");
  await expect(page.getByText("다음 할 일")).toBeVisible();
});

test("가게가 비어 있는 원장님도 대시보드가 열린다", async ({ page }) => {
  await login(page, "owner2@example.com");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("shell-shop-name")).toBeVisible();
});

test("매니저 로그인 → 관리자 화면이 열린다", async ({ page }) => {
  await login(page, "manager@example.com");
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText("매니저 화면")).toBeVisible();
});

test("원장님은 관리자 화면에 들어갈 수 없다", async ({ page }) => {
  await login(page, "owner@example.com");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dashboard$/);
});
