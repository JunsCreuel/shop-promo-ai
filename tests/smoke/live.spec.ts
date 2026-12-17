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

  test("첫 화면: 인사 · 상담 신청서 · 사진", async ({ page }) => {
    await open(page, "/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("홍보 담당자가 생깁니다");
    await expect(page.getByRole("banner").getByRole("link", { name: "상담 신청" })).toBeVisible();
    for (const label of ["가게 이름", "연락처", "업종"]) await expect(page.getByLabel(label)).toBeVisible();
    for (const p of ["hero-1400.webp", "owner-1100.webp", "window-1100.webp", "smile-1000.webp", "moru-card-1.webp", "moru-card-2.webp", "moru-strawberry.webp", "moru-strawberry.mp4", "bagel-original.webp", "bagel-draft.webp", "bagel-final.webp", "wall-gopchang.webp", "wall-donkatsu.webp", "wall-matcha.webp", "wall-fitness.webp", "wall-facial.webp"]) expect((await page.request.get(`/alley/${p}`)).status(), p).toBe(200);
  });

  test("첫 화면: 카드 넘기기 · 릴스 재생 · 시안 바꿔 보기 · 크게 보기", async ({ page }) => {
    await open(page, "/");
    await page.getByRole("button", { name: "다음 카드" }).click();
    await expect(page.getByText("2 / 2")).toBeVisible();
    await page.getByRole("button", { name: "이전 카드" }).click();
    await expect(page.getByText("1 / 2")).toBeVisible();
    await page.getByRole("button", { name: "릴스 재생" }).click();
    await expect(page.getByRole("button", { name: "릴스 정지" })).toBeVisible();
    await page.getByRole("button", { name: "수정본" }).click();
    await expect(page.getByRole("button", { name: "수정본" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "한글 메뉴명을 키운 쪽파 크림치즈 베이글 포스터 크게 보기" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("첫 화면: 패키지 값 · 질문 펼치기, 로그인 링크와 \"준비 중\" 없음", async ({ page }) => {
    await open(page, "/");
    const main = page.getByRole("main");
    for (const price of ["450,000원", "350,000원", "850,000원", "650,000원", "선착순 10곳 한정 할인"]) await expect(main.getByText(price, { exact: true }).first()).toBeVisible();
    await expect(main.locator("#plans").getByRole("heading", { name: "프리미엄" })).toBeVisible();
    await expect(main.locator("#plans").getByRole("link", { name: "상담 문의" })).toBeVisible();
    for (const id of ["service", "work", "process", "plans", "faq", "consult"]) await expect(main.locator(`#${id}`).getByRole("heading", { level: 2 })).toBeVisible();
    const answer = main.getByText("프로모는 1개월 단위로 계약합니다.");
    await expect(answer).toBeHidden();
    await main.getByText("최소 계약 기간이 있나요?").focus();
    await main.getByText("최소 계약 기간이 있나요?").click();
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
    await expect(page.getByRole("link", { name: "상담 신청" }).last()).toBeVisible();
  });

  test("자주 묻는 질문: 계약 · 비용 질문이 보이고 로그인 · 결제 안내는 목록에 없다", async ({ page }) => {
    await open(page, "/help");
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: "최소 계약 기간이 있나요?" })).toBeVisible();
    await expect(main.getByRole("link", { name: "결제는 어떻게 하나요?" })).toHaveCount(0);
    await expect(main.getByRole("link", { name: "로그인 상태가 유지되나요?" })).toHaveCount(0);
  });

  test("예전 관리 서비스 주소 → 첫 화면 상담 신청", async ({ page }) => {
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
