import { expect, test, type Page } from "@playwright/test";

/**
 * 배포 후 사이트 점검 (회귀 테스트). 기능을 추가할 때마다 예전 화면이 깨지지 않았는지 자동으로 본다.
 * - 로그인 없이: 공개 화면이 열리는지, 로그인 화면으로 보내는지, API 가 "로그인 필요"로 막는지 (서버 오류 500 이 아니라)
 * - 시험 계정으로(SMOKE_TEST_KEY 가 있을 때만): 작업 화면·내 디자인·관리 서비스가 오류 없이 열리는지, 관리자 도구 화면은 만들기로 돌아가는지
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
  for (const path of ["/", "/pricing", "/brand", "/login", "/terms", "/privacy", "/help", "/help/how-to-make"]) {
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

  // 2026-11-28 대표 목록: 탭 아이콘 · 검색 로봇 안내가 404 였음
  test("탭 아이콘 · robots.txt", async ({ request }) => {
    for (const p of ["/favicon.ico", "/icon.png"]) expect((await request.get(p)).status(), p).toBe(200);
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain("Disallow: /admin");
  });

  // P-013 ① (2026-11-26 대표 승인 P-012 ③): 만들기 1·2단계는 로그인 없이, "만들기"를 누를 때 로그인
  test("만들기 화면은 로그인 없이 1단계가 열림", async ({ page }) => {
    await open(page, "/create");
    await expect(page).toHaveURL(/\/create(\?|$)/);
    // P-019 대화형 만들기: 첫 질문 + 바닥 입력창의 상품 · 디자인 칩
    await expect(page.getByRole("heading", { name: /홍보물 직접 제작|제작을 원하시나요|가게 이름은|이 내용으로 제작할까요/ }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^상품 / })).toBeVisible();
    // P-020 A: 첫 화면 = 가운데 입력창 + 상품 아이콘 한 줄 (오른쪽 디자인 예시 패널은 입력한 뒤)
    await expect(page.getByRole("group", { name: "만들 것" }).first()).toBeVisible();
  });

  for (const path of ["/designs", "/designs/abcdef123456", "/designs/edit", "/designs/abcdef123456/edit", "/me", "/create/cards", "/create/blog", "/create/blog-photos", "/create/menu", "/create/photo-poster", "/create/coupon", "/create/event", "/banner", "/admin/stats", "/admin/design-copies", "/admin/rate", "/admin/event-eval", "/admin/showcase", "/admin/leads", "/admin/clients", "/admin/briefs", "/admin/campaign", "/my-shop", "/app"]) {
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
    ["POST", "/api/designs/abcdef123456/edit"],
    ["POST", "/api/designs/abcdef123456/piece-text"],
    ["GET", "/api/admin/design-copies"],
    ["POST", "/api/admin/design-copies"],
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
    ["POST", "/api/admin/store-strip"],
    ["GET", "/api/my-shop"],
    ["POST", "/api/my-shop/assets"],
    ["GET", "/api/admin/ratings"],
    ["POST", "/api/admin/ratings"],
    ["POST", "/api/funnel"],
    ["GET", "/api/app/home"],
    ["POST", "/api/app/chat"],
    ["POST", "/api/app/device"],
    ["PATCH", "/api/app/proofs"],
    ["POST", "/api/clients/work"],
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

  // P-019 대화형 만들기 (2026-11-28): 무엇을 알릴까요 → 업종 → 홍보 → 가게 이름 → 확인. 보낸 답은 말풍선, 누르면 그 차례로 (만들기는 누르지 않음 — 그림 비용)
  test("홍보물 만들기 화면 (대화)", async ({ page }) => {
    await open(page, "/create");
    await expect(page).toHaveURL(/\/create(\?|$)/);
    await expect(page.getByRole("heading", { name: "무엇을 알릴까요?" })).toBeVisible();
    await page.getByLabel("알릴 내용").fill("점검 문구 평일 점심 정식 7,000원");
    await page.getByRole("button", { name: "보내기" }).click();
    await expect(page.getByRole("button", { name: /점검 문구 .* 바꾸기/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /제작을 원하시나요|원하시나요|가게 이름은|이 내용으로 제작할까요/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^상품 / })).toBeVisible();
    // P-019 ② · P-020 A: 넓은 화면(1280 이상)은 입력한 뒤 오른쪽에 디자인 예시 패널
    if ((page.viewportSize()?.width ?? 0) >= 1280) await expect(page.getByRole("region", { name: "디자인 예시" })).toBeVisible();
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

  // 사이트는 손님에게 무료 체험만 (src/lib/site/areas.ts): 관리자 도구 화면은 손님 계정이면 만들기 첫 화면으로
  for (const path of ["/create/cards", "/create/blog", "/create/event", "/create/menu", "/create/coupon", "/banner", "/app", "/dashboard"]) {
    test(`관리자 도구 ${path} → 손님은 만들기로`, async ({ page }) => {
      await open(page, path);
      await expect(page).toHaveURL(/\/create(\?|$)/);
    });
  }

  test("관리 서비스(상담 신청)·첫 화면(로고)", async ({ page }) => {
    await open(page, "/pricing");
    await expect(page.getByRole("heading", { name: "상담 신청" })).toBeVisible();
    await open(page, "/?home=1");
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
