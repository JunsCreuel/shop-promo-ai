import { expect, test, type Page } from "@playwright/test";

/**
 * 배포 후 사이트 점검 (회귀 테스트). 기능을 추가할 때마다 예전 화면이 깨지지 않았는지 자동으로 본다.
 * - 로그인 없이: 공개 화면이 열리는지, 로그인 화면으로 보내는지, API 가 "로그인 필요"로 막는지 (서버 오류 500 이 아니라)
 * - 시험 계정으로(SMOKE_TEST_KEY 가 있을 때만): 작업 화면·내 디자인·카드뉴스·블로그·요금제가 오류 없이 열리는지
 * AI 는 부르지 않는다. 새 화면을 만들면 아래 목록에 한 줄씩 더한다.
 */

const KEY = process.env.SMOKE_TEST_KEY ?? "";
const ERROR_TEXT = /This page couldn.t load|Application error|Internal Server Error|server-side exception/i;

async function open(page: Page, path: string) {
  const res = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(res, `${path} 응답 없음`).not.toBeNull();
  expect(res!.status(), `${path} 상태 코드`).toBeLessThan(500);
  await page.waitForLoadState("load");
  await expect(page.locator("body")).not.toHaveText(ERROR_TEXT);
  return res!;
}

test.describe("로그인 없이", () => {
  for (const path of ["/", "/pricing", "/login", "/terms", "/privacy", "/help", "/help/how-to-make"]) {
    test(`공개 화면 ${path}`, async ({ page }) => {
      await open(page, path);
    });
  }

  test("첫 화면 공유 카드: 제목·설명·그림(og.png 전체 주소)", async ({ page }) => {
    await open(page, "/");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /PROMO/);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", /.+/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /^https:\/\/.+\/og\.png$/);
    const img = await page.request.get("/og.png");
    expect(img.status()).toBe(200);
  });

  // P-013 ① (2026-11-26 대표 승인 P-012 ③): 만들기 1·2단계는 로그인 없이, "만들기"를 누를 때 로그인
  test("만들기 화면은 로그인 없이 1단계가 열림", async ({ page }) => {
    await open(page, "/create");
    await expect(page).toHaveURL(/\/create(\?|$)/);
    await expect(page.getByRole("heading", { name: /어떤 가게인가요|어떤 홍보인가요|무엇을 만들까요/ }).first()).toBeVisible();
  });

  for (const path of ["/designs", "/designs/abcdef123456", "/me", "/create/cards", "/create/blog", "/create/blog-photos", "/create/menu", "/create/photo-poster", "/create/coupon", "/create/event", "/banner", "/admin/stats", "/admin/rate", "/admin/event-eval", "/admin/showcase"]) {
    test(`로그인 필요 화면 ${path} → 로그인으로`, async ({ page }) => {
      await open(page, path);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  const apis: [string, string][] = [
    ["GET", "/api/designs"],
    ["POST", "/api/auto/analyze"],
    ["POST", "/api/auto/design"],
    ["POST", "/api/auto/photos"],
    ["POST", "/api/auto/research"],
    ["POST", "/api/auto/cutout"],
    ["POST", "/api/auto/image"],
    ["POST", "/api/auto/finish"],
    ["POST", "/api/auto/full"],
    ["POST", "/api/auto/split"],
    ["POST", "/api/auto/detach"],
    ["POST", "/api/auto/photo"],
    ["POST", "/api/auto/blog-photos"],
    ["POST", "/api/auto/blog-photos/photo"],
    ["POST", "/api/auto/menu"],
    ["POST", "/api/auto/edit"],
    ["POST", "/api/auto/fill"],
    ["POST", "/api/auto/cards"],
    ["POST", "/api/auto/blog"],
    ["POST", "/api/onboarding"],
    ["POST", "/api/event"],
    ["POST", "/api/event/plan"],
    ["GET", "/api/admin/event-eval"],
    ["POST", "/api/admin/event-eval"],
    ["GET", "/api/admin/showcase"],
    ["POST", "/api/admin/showcase"],
    ["POST", "/api/admin/members/someone123"],
    ["POST", "/api/admin/lab"],
    ["GET", "/api/admin/ratings"],
    ["POST", "/api/admin/ratings"],
    ["POST", "/api/funnel"],
  ];
  for (const [method, path] of apis) {
    test(`API ${method} ${path} → 로그인 필요로 막힘`, async ({ request }) => {
      const res = await request.fetch(path, { method, data: method === "POST" ? {} : undefined });
      expect(res.status(), `${path} 가 서버 오류 없이 막혀야 함`).toBeGreaterThanOrEqual(400);
      expect(res.status(), `${path} 가 서버 오류 없이 막혀야 함`).toBeLessThan(500);
    });
  }

  // P-015 (2026-11-28): 구글 로그인 처리 화면을 우리 주소로 프록시 (한 탭 리디렉트용). 우리 화면 넣기 금지(DENY)가 붙으면 안 됨
  test("구글 로그인 처리 화면이 우리 주소로 열림 (/__/auth/handler 200)", async ({ request }) => {
    const res = await request.get("/__/auth/handler");
    expect(res.status()).toBe(200);
    expect(res.headers()["x-frame-options"] ?? "").not.toBe("DENY");
    expect(await res.text()).toContain("handler.js");
  });

  test("시험 로그인은 키가 틀리면 404", async ({ request }) => {
    const res = await request.post("/api/test/login", { headers: { "x-smoke-key": "wrong-key-wrong-key-wrong-key" } });
    expect(res.status()).toBe(404);
  });
});

test.describe("시험 계정으로", () => {
  test.skip(!KEY, "SMOKE_TEST_KEY 가 없어서 로그인 점검은 건너뜀");

  test.beforeEach(async ({ page }) => {
    const res = await page.request.post("/api/test/login", { headers: { "x-smoke-key": KEY } });
    const body = await res.json().catch(() => ({}));
    expect(res.status(), `시험 로그인 실패: ${JSON.stringify(body)}`).toBe(200);
  });

  // 2026-11-25 3단계: 1 고르기(업종·상품·홍보, 다음) → 2 내용 적기(가게 이름·알릴 내용, 만들기) → 3 확인.
  // P-002: 고른 묶음은 한 줄 + "바꾸기"로 접힌다 (가입 질문에서 업종을 골랐으면 처음부터 접혀 있음)
  test("홍보물 만들기 화면 (입력 양식)", async ({ page }) => {
    await open(page, "/create");
    await expect(page).toHaveURL(/\/create(\?|$)/);
    // P-012 묶음 3 · P-013 묶음 D(상황 먼저): 업종을 이미 골랐으면 맨 위 칩("업종 ○○ 바꾸기")이고 큰 질문은 "어떤 홍보인가요?"
    await expect(page.getByRole("heading", { name: /어떤 가게인가요|어떤 홍보인가요|무엇을 만들까요/ }).first()).toBeVisible();
    const food = page.getByRole("button", { name: /^음식점/ });
    if (await food.count()) await food.first().click();
    await expect(page.getByRole("button", { name: "바꾸기" }).first()).toBeVisible();
    await page.getByRole("button", { name: /^다음/ }).first().click();
    await expect(page.getByLabel("가게 이름")).toBeVisible();
    await expect(page.getByRole("button", { name: /^만들기/ }).first()).toBeVisible();
  });

  test("내 디자인", async ({ page }) => {
    await open(page, "/designs");
    await expect(page.getByRole("heading", { name: "내 디자인" })).toBeVisible();
  });

  test("마이페이지", async ({ page }) => {
    await open(page, "/me");
    await expect(page.getByRole("heading", { name: "마이페이지" })).toBeVisible();
    await expect(page.getByRole("button", { name: /로그아웃/ })).toBeVisible();
  });

  test("카드뉴스", async ({ page }) => {
    await open(page, "/create/cards");
  });

  test("블로그 글", async ({ page }) => {
    await open(page, "/create/blog");
    await expect(page.locator("body")).not.toContainText("전용이에요");
  });

  test("첫 방문 이벤트 입력 양식", async ({ page }) => {
    await open(page, "/create/event");
    await expect(page.getByRole("heading", { name: "첫 방문 이벤트" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^저장/ })).toBeVisible();
  });

  test("요금제·첫 화면(로고)", async ({ page }) => {
    await open(page, "/pricing");
    await open(page, "/?home=1");
  });

  test("편집기", async ({ page }) => {
    await open(page, "/banner");
  });

  test("가입 후 질문은 이미 답한 계정이면 작업 화면으로", async ({ page }) => {
    await open(page, "/create/welcome");
    await expect(page).toHaveURL(/\/create(\?|$)/);
  });

  test("내 디자인 목록 API", async ({ page }) => {
    const res = await page.request.get("/api/designs");
    expect(res.status()).toBe(200);
  });

  test("관리자 화면은 원장님 계정에 막힘", async ({ page }) => {
    const res = await page.request.post("/api/admin/members/someone123", { data: { plan: "pro" } });
    expect(res.status()).toBe(403);
    const ev = await page.request.post("/api/admin/event-eval", { data: {} });
    expect(ev.status()).toBe(403);
    const sc = await page.request.get("/api/admin/showcase");
    expect(sc.status()).toBe(403);
  });
});
