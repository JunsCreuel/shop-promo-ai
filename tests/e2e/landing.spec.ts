import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * 모듈 C (랜딩: 템플릿·문구·공개·손님 페이지) 화면 테스트.
 * - 예시 데이터(scripts/seed.ts)는 읽기만 한다 (다른 테스트·모듈과 같이 쓰므로 고치지 않음).
 * - 고치는 시험은 테스트가 직접 가입한 새 원장님(modc-e2e-...) 가게에서만 한다.
 * - AI 호출(/api/ai/*)은 모듈 A 몫이라 여기서는 부르지 않는다.
 */

const ORIGIN_HEADERS = (page: Page) => ({ Origin: new URL(page.url() || "http://localhost").origin });
const AUTH_EMULATOR = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL ?? "http://127.0.0.1:9099";

async function login(page: Page, email: string, password = "password123") {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(password);
  await page.getByRole("button", { name: "로그인" }).click();
  await page.waitForURL(/\/(dashboard|admin)/);
}

/** 새 원장님 가입(인증 에뮬레이터) + 세션 쿠키 + 가게 만들기 (모듈 B 의 POST /api/shop) */
async function signupWithShop(page: Page, request: APIRequestContext) {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const email = `modc-e2e-${stamp}@example.com`;
  const signUp = await request.post(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`, {
    data: { email, password: "password123", returnSecureToken: true },
  });
  const { idToken } = (await signUp.json()) as { idToken: string };
  await page.goto("/");
  const session = await page.request.post("/api/auth/session", { data: { idToken }, headers: ORIGIN_HEADERS(page) });
  expect(session.ok()).toBeTruthy();
  const slug = `modc-e2e-${stamp}`;
  const created = await page.request.post("/api/shop", {
    data: { name: "모듈C 시험 가게", category: "피부관리실", region: { city: "서울", district: "마포구", neighborhood: "망원동" }, slug },
    headers: ORIGIN_HEADERS(page),
  });
  expect(created.ok()).toBeTruthy();
  const { shopId } = (await created.json()) as { shopId: string };
  return { email, shopId, slug };
}

test.describe("손님용 가게 페이지 /s/[slug]", () => {
  test("공개 중인 가게: 문구·가격·지도·예약 링크가 보이고 메모는 없다", async ({ page }) => {
    const res = await page.goto("/s/example-skin");
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle("예시 피부관리실");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("성수동 골목 안 조용한 관리실");
    await expect(page.getByText("70,000원")).toBeVisible();
    await expect(page.getByText("1시간").first()).toBeVisible();
    await expect(page.getByText("첫 방문 20% 할인")).toBeVisible();
    await expect(page.getByRole("link", { name: /네이버 지도에서 보기/ })).toHaveAttribute("href", /^https:\/\/map\.naver\.com\//);
    await expect(page.getByRole("link", { name: /네이버 예약하기/ }).first()).toHaveAttribute("href", "https://example.com/booking");
    const html = await page.content();
    expect(html).not.toContain("내부 메모");
    expect(html).not.toContain("매니저 메모");
    expect(html).not.toContain("seed-owner");
    expect(html).not.toContain("(확인 필요)");
    // 공유 미리보기 (Open Graph)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "예시 피부관리실");
  });

  test("FAQ 는 눌러서 열린다 (자바스크립트 없이 <details>)", async ({ page }) => {
    await page.goto("/s/example-skin");
    await page.getByText("회원권을 꼭 끊어야 하나요?").click();
    await expect(page.getByText("회원권 권유 없이 원하시는 관리만")).toBeVisible();
  });

  test("없는 주소는 404", async ({ page }) => {
    const res = await page.goto("/s/no-such-shop-modc");
    expect(res?.status()).toBe(404);
  });
});

test.describe("편집 화면 (예시 계정, 읽기만)", () => {
  test("템플릿 세 가지와 글 칸이 보인다", async ({ page }) => {
    await login(page, "owner@example.com");
    await page.goto("/dashboard/design");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("페이지 디자인·문구");
    for (const id of ["calm", "warm", "minimal"]) await expect(page.getByTestId(`template-option-${id}`)).toBeVisible();
    await expect(page.getByTestId("slot-hero.headline")).toContainText("성수동 골목 안 조용한 관리실");
    await expect(page.getByRole("button", { name: /AI로 문구/ })).toBeVisible();
  });

  test("미리보기·공개 화면: 미리보기와 공개 버튼", async ({ page }) => {
    await login(page, "owner@example.com");
    await page.goto("/dashboard/publish");
    await expect(page.getByTestId("preview-frame")).toContainText("성수동 골목 안 조용한 관리실");
    await expect(page.getByTestId("publish-button")).toBeVisible();
  });
});

test.describe("권한 (다른 가게는 고칠 수 없다)", () => {
  test("다른 원장님 가게는 고치거나 비공개로 바꿀 수 없다", async ({ page }) => {
    await login(page, "owner2@example.com");
    const headers = ORIGIN_HEADERS(page);
    const other = await page.request.post("/api/landing/slot", { data: { shopId: "example-shop", slotId: "closing.line", text: "남의 가게" }, headers });
    expect(other.status()).toBe(403);
    const unpublish = await page.request.post("/api/landing/unpublish", { data: { shopId: "example-shop" }, headers });
    expect(unpublish.status()).toBe(403);
  });

  test("매니저도 라이트 가게는 고칠 수 없다 (대신 수정은 프리미엄만)", async ({ page }) => {
    await login(page, "manager@example.com");
    const lite = await page.request.post("/api/landing/template", {
      data: { shopId: "example-shop", templateId: "warm" },
      headers: ORIGIN_HEADERS(page),
    });
    expect(lite.status()).toBe(403);
    expect((await lite.json()).code).toBe("plan_not_allowed");
  });

  test("다른 사이트에서 온 요청은 403", async ({ page }) => {
    await login(page, "owner@example.com");
    const res = await page.request.post("/api/landing/slot", {
      data: { shopId: "example-shop", slotId: "closing.line", text: "x" },
      headers: { Origin: "https://evil.example" },
    });
    expect(res.status()).toBe(403);
  });
});

test.describe("새 원장님 가게에서 고치기", () => {
  test("직접 쓴 문구·템플릿이 저장되고, 결제 전에는 공개되지 않는다", async ({ page, request }) => {
    const { shopId, slug } = await signupWithShop(page, request);
    const headers = ORIGIN_HEADERS(page);

    // 직접 고치기 (제어 문자는 지워짐, 글자 수 넘으면 400)
    const saved = await page.request.post("/api/landing/slot", { data: { shopId, slotId: "hero.headline", text: "망원동\n작은 관리실" }, headers });
    expect(await saved.json()).toMatchObject({ ok: true, text: "망원동 작은 관리실" });
    const tooLong = await page.request.post("/api/landing/slot", {
      data: { shopId, slotId: "hero.ctaLabel", text: "열 글자가 넘는 아주 긴 버튼 글" },
      headers,
    });
    expect(tooLong.status()).toBe(400);

    // 템플릿 고르기 (화면에서)
    await page.goto("/dashboard/design");
    await expect(page.getByTestId("slot-hero.headline")).toContainText("망원동 작은 관리실");
    await page.getByTestId("template-option-minimal").getByRole("button", { name: "이 템플릿 쓰기" }).click();
    await expect(page.getByTestId("template-option-minimal")).toContainText("쓰는 중");

    // 직접 고치기 (화면에서)
    const closing = page.getByTestId("slot-closing.line");
    await closing.getByRole("button", { name: "직접 고치기" }).click();
    await closing.getByRole("textbox").fill("편하게 들러 주세요");
    await closing.getByRole("button", { name: "저장" }).click();
    await expect(closing).toContainText("편하게 들러 주세요");
    await expect(closing).toContainText("직접 고침");

    // 결제 전: 공개 화면에서 막히고, 서버도 막는다
    await page.goto("/dashboard/publish");
    await expect(page.getByText("요금제 결제가 끝나야 손님에게 페이지가 보여요.")).toBeVisible();
    await expect(page.getByTestId("publish-button")).toBeDisabled();
    const publish = await page.request.post("/api/landing/publish", { data: { shopId, checkGenerationId: "nope" }, headers: ORIGIN_HEADERS(page) });
    expect(publish.status()).toBe(409);
    expect(await publish.json()).toMatchObject({ reason: "not_ready" });

    // 손님 페이지는 "준비 중" + 검색 제외
    await page.goto(`/s/${slug}`);
    await expect(page.getByText("가게 페이지를 준비하고 있어요")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    expect(await page.content()).not.toContain("망원동 작은 관리실");
  });
});
