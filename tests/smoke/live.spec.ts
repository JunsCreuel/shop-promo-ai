import { expect, test, type Page } from "@playwright/test";

/**
 * 배포 후 사이트 점검 (회귀 테스트). 기능을 추가할 때마다 예전 화면이 깨지지 않았는지 자동으로 본다.
 * - 로그인 없이: 공개 화면이 열리는지, 로그인 화면으로 보내는지, API 가 "로그인 필요"로 막는지 (서버 오류 500 이 아니라)
 * AI 는 부르지 않는다. 새 화면을 만들면 아래 목록에 한 줄씩 더한다.
 */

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
  for (const path of ["/", "/pricing", "/brand", "/login", "/terms", "/privacy", "/help", "/help/how-to-make", "/help/contract-term"]) {
    test(`공개 화면 ${path}`, async ({ page }) => {
      await open(page, path);
    });
  }

  test("사장님 시안 확인: 없는 링크는 안내만, 영상 · 답은 404, 링크 만들기는 관리자만", async ({ page, request }) => {
    const none = "x".repeat(32);
    await open(page, `/review/${none}`);
    await expect(page.getByRole("heading", { name: "시안을 찾을 수 없어요" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    expect((await request.get(`/api/review/${none}/video`)).status()).toBe(404);
    expect((await request.post(`/api/review/${none}`, { data: { do: "ok" } })).status()).toBe(404);
    expect((await request.get("/api/admin/reels/review?works=")).status()).toBe(401);
  });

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

  test("첫 화면: 인사 · 무료 체험 신청서 · 사진", async ({ page }) => {
    await open(page, "/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("누가 챙기고 있나요?");
    await expect(page.getByRole("banner").getByRole("link", { name: "2주 무료 체험 신청" })).toBeVisible();
    for (const label of ["상호 또는 회사명", "연락처", "업종"]) await expect(page.getByLabel(label)).toBeVisible();
    await expect(page.locator("main > section:first-child dl, #process dl, #work video")).toHaveCount(0);
    for (const file of ["lento", "forum", "dam", "gyeol", "moru-cover"]) {
      await expect(page.locator(`#work img[src="/alley/${file}.webp"]`)).toHaveCount(1);
      expect((await page.request.get(`/alley/${file}.webp`)).status(), file).toBe(200);
    }
    await expect(page.locator('#work img:is([src*="mall-sale"], [src*="event-briefing"], [src*="wall-"], [src*="moru-strawberry"])')).toHaveCount(0);
    for (const p of ["mall-sale.webp", "event-briefing.webp", "hero-1400.webp", "owner-1100.webp", "window-1100.webp", "smile-1000.webp", "moru-feed-1.webp", "moru-feed-2.webp", "moru-strawberry.webp", "bagel-poster.webp", "wall-gopchang.webp", "wall-donkatsu.webp", "wall-matcha.webp", "wall-fitness.webp", "wall-facial.webp"]) expect((await page.request.get(`/alley/${p}`)).status(), p).toBe(200);
  });

  test("첫 화면: 카드 넘기기 · 포스터 크게 보기", async ({ page }) => {
    await open(page, "/");
    await page.getByRole("button", { name: "다음 카드" }).click();
    await expect(page.getByText("2 / 2")).toBeVisible();
    await page.getByRole("button", { name: "이전 카드" }).click();
    await expect(page.getByText("1 / 2")).toBeVisible();
    await page.getByRole("button", { name: "밀담 베이커리 신메뉴 쪽파 크림치즈 베이글 4,800원 포스터 크게 보기" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("첫 화면: 체험 조건 · 질문 펼치기, 정하지 않은 값과 로그인 링크 없음", async ({ page }) => {
    await open(page, "/");
    const main = page.getByRole("main");
    for (const id of ["service", "work", "process", "trial", "faq", "consult"]) await expect(main.locator(`#${id}`).getByRole("heading", { level: 2 })).toBeVisible();
    await expect(main.locator("#trial")).toContainText("총 10곳");
    await expect(main.locator("#trial")).toContainText("정식 요금은 아직 정해지지 않았습니다.");
    await expect(page.locator("body")).not.toContainText(/만 원|0,000원부터|선착순|방문 촬영|무제한|네이버 플레이스|상담 신청/);
    const answer = main.getByText("2주 동안 프로모 이용료는 없습니다.");
    await expect(answer).toBeHidden();
    await main.getByText("체험 중에 따로 내는 비용이 있나요?").focus();
    await main.getByText("체험 중에 따로 내는 비용이 있나요?").click();
    await expect(answer).toBeVisible();
    await expect(page.getByRole("banner").getByRole("link", { name: "로그인" })).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("준비 중");
  });

  test("첫 화면: 어느 폭에서도 가로로 밀리지 않는다", async ({ page }) => {
    for (const width of [1440, 1024, 801, 768, 390, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await open(page, "/");
      expect(await page.evaluate(() => document.documentElement.scrollWidth), String(width)).toBeLessThanOrEqual(width);
    }
    await expect(page.getByRole("link", { name: "2주 무료 체험 신청" }).last()).toBeVisible();
  });

  test("자주 묻는 질문: 무료 체험 질문이 보이고 로그인 · 결제 안내는 목록에 없다", async ({ page }) => {
    await open(page, "/help");
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: "2주 무료 체험에서는 무엇을 맡길 수 있나요?" })).toBeVisible();
    await expect(main.getByRole("link", { name: "결제는 어떻게 하나요?" })).toHaveCount(0);
    await expect(main.getByRole("link", { name: "로그인 상태가 유지되나요?" })).toHaveCount(0);
  });

  test("예전 관리 서비스 주소 → 첫 화면 신청서", async ({ page }) => {
    await open(page, "/pricing");
    await expect(page).toHaveURL(/#consult$/);
  });

  for (const path of ["/create", "/designs", "/designs/abcdef123456", "/designs/edit", "/designs/abcdef123456/edit", "/me", "/create/cards", "/create/blog", "/create/menu", "/create/coupon", "/admin/stats", "/admin/design-copies", "/admin/rate", "/admin/leads", "/admin/clients", "/admin/briefs", "/admin/app-requests", "/admin/campaign", "/admin/reels", "/admin/studio", "/admin/studio/start", "/my-shop", "/app"]) {
    test(`로그인 필요 화면 ${path} → 로그인으로`, async ({ page }) => {
      await open(page, path);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  const apis: [string, string][] = [
    ["GET", "/api/designs"],
    ["POST", "/api/auto/analyze"],
    ["POST", "/api/auto/photos"],
    ["POST", "/api/auto/research"],
    ["POST", "/api/auto/cutout"],
    ["POST", "/api/auto/image"],
    ["POST", "/api/auto/full"],
    ["GET", "/api/admin/design-copies"],
    ["POST", "/api/admin/design-copies"],
    ["POST", "/api/auto/photo"],
    ["POST", "/api/auto/menu"],
    ["POST", "/api/auto/edit"],
    ["POST", "/api/auto/fill"],
    ["POST", "/api/auto/cards"],
    ["POST", "/api/auto/blog"],
    ["POST", "/api/onboarding"],
    ["POST", "/api/admin/members/someone123"],
    ["POST", "/api/admin/lab"],
    ["POST", "/api/admin/store-strip"],
    ["POST", "/api/admin/reels/plan"],
    ["POST", "/api/admin/reels/look"],
    ["POST", "/api/admin/studio"],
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
});
