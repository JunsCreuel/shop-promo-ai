import { expect, test, type Page } from "@playwright/test";

/**
 * 배너 (모듈 D) 화면 테스트. scripts/seed.ts 의 예시 계정을 쓴다.
 * - owner@example.com  : "예시 피부관리실" (라이트, 구독 manual, 이벤트 e1, 메뉴 4개) — shopId example-shop
 * - owner2@example.com : 비어 있는 가게, 구독 없음
 * - manager@example.com: 매니저 (라이트 가게는 보기만)
 *
 * AI(/api/ai/banner)는 page.route 로 가짜 응답을 준다 (모듈 A 의 mock 모드와 상관없이 같은 결과).
 */

const SHOP = "example-shop";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill("password123");
  await page.getByRole("button", { name: "로그인" }).click();
  await page.waitForURL(/\/(dashboard|admin)/);
}

/** P3 가짜 출력: 같은 순번 = 세 크기의 같은 메시지 */
function fakeP3(bannerType: string) {
  const slots =
    bannerType === "menuBoard"
      ? [
          { slotId: "header", candidates: { square: ["관리 메뉴 안내", "가을 추천 관리"], portrait: ["관리 메뉴 안내", "가을 추천 관리"], story: ["관리 메뉴 안내", "가을 추천 관리"] } },
          { slotId: "tagline", candidates: { square: ["원장이 직접 관리해요", "조용히 쉬어 가요"], portrait: ["원장이 직접 관리해요", "조용히 쉬어 가요"], story: ["원장이 직접 관리해요", "조용히 쉬어 가요"] } },
        ]
      : [
          { slotId: "title", candidates: { square: ["첫 방문 이벤트", "처음 오시는 날"], portrait: ["첫 방문 손님 이벤트", "처음 오시는 날 선물"], story: ["첫 방문 손님을 위한 이벤트", "처음 오시는 날의 선물"] } },
          { slotId: "subtitle", candidates: { square: ["조용한 관리실에서 편안하게", "수분 가득 진정 관리"], portrait: ["조용한 관리실에서 편안하게", "수분 가득 진정 관리"], story: ["조용한 관리실에서 편안하게", "수분 가득 진정 관리"] } },
          { slotId: "ctaLine", candidates: { square: ["네이버에서 예약하세요", "프로필 링크에서 예약하세요"], portrait: ["네이버에서 예약하세요", "프로필 링크에서 예약하세요"], story: ["네이버에서 예약하세요", "프로필 링크에서 예약하세요"] } },
        ];
  return {
    sizes: (["square", "portrait", "story"] as const).map((size) => ({
      size,
      slots: slots.map((s) => ({ slotId: s.slotId, candidates: s.candidates[size] })),
    })),
    recommendedPhotoId: "",
    notApplied: "",
  };
}

async function mockAi(page: Page) {
  await page.route("**/api/ai/banner", async (route) => {
    const body = route.request().postDataJSON() as { bannerType: string };
    await route.fulfill({
      json: { ok: true, data: { copy: fakeP3(body.bannerType), conditionsShortProposal: null }, generationId: null, remaining: null, warnings: [], mode: "mock" },
    });
  });
}

test("원장님: 배너 화면이 열리고 세 크기 미리보기가 그려진다", async ({ page }) => {
  await login(page, "owner@example.com");
  await page.goto("/dashboard/banners");
  await expect(page.getByRole("heading", { name: "배너", level: 1 })).toBeVisible();
  await expect(page.getByLabel("알릴 이벤트")).toHaveValue("e1");
  // 혜택·조건은 가게 데이터에서 그대로
  await expect(page.getByText("첫 방문 20% 할인").first()).toBeVisible();
  const images = page.getByRole("img", { name: /배너 미리보기/ });
  await expect(images).toHaveCount(3);
  for (const img of await images.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 30_000 }).toBe(1080);
  }
});

test("원장님: 후보 묶음을 고르면 세 크기에 같이 들어간다 (이벤트)", async ({ page }) => {
  await mockAi(page);
  await login(page, "owner@example.com");
  await page.goto("/dashboard/banners");
  await page.getByRole("button", { name: /문구 (다시 )?만들기/ }).click();
  await page.getByRole("radio", { name: /처음 오시는 날/ }).first().click();
  const title = page.getByRole("group", { name: "제목" });
  await expect(title.getByLabel("정사각", { exact: true })).toHaveValue("처음 오시는 날");
  await expect(title.getByLabel("세로", { exact: true })).toHaveValue("처음 오시는 날 선물");
  await expect(title.getByLabel("스토리", { exact: true })).toHaveValue("처음 오시는 날의 선물");
  // 글자 수를 넘기면 저장 전에 알려 준다
  await title.getByLabel("정사각", { exact: true }).fill("가".repeat(13));
  await expect(title.getByText("13/12")).toBeVisible();
});

test("원장님: 메뉴판 문구를 골라 저장하면 미리보기가 새로 그려진다", async ({ page }) => {
  await mockAi(page);
  await login(page, "owner@example.com");
  await page.goto("/dashboard/banners");
  await page.getByRole("radio", { name: /메뉴·가격표/ }).click();
  await expect(page.getByText("수분 진정 관리").first()).toBeVisible();
  await page.getByRole("button", { name: /문구 (다시 )?만들기/ }).click();
  // 이번에 고를 묶음: 지금 저장된 것과 다른 쪽
  const header = page.getByRole("group", { name: "머리말" });
  const current = await header.getByLabel("정사각", { exact: true }).inputValue();
  await header.getByRole("radio", { name: current === "가을 추천 관리" ? /관리 메뉴 안내/ : /가을 추천 관리/ }).click();
  const before = await page.getByRole("img", { name: "정사각 배너 미리보기" }).getAttribute("src");
  await page.getByRole("button", { name: "이 문구로 저장하기" }).click();
  await expect(page.getByRole("button", { name: "저장됨" })).toBeVisible();
  await expect.poll(() => page.getByRole("img", { name: "정사각 배너 미리보기" }).getAttribute("src")).not.toBe(before);
});

test("다른 원장님은 남의 가게 배너를 보거나 저장할 수 없다", async ({ page }) => {
  await login(page, "owner2@example.com");
  const image = await page.request.get(`/api/banner/${SHOP}/event/square?target=e1`);
  expect(image.status()).toBe(403);
  const save = await page.request.post("/api/banner/copy", {
    headers: { Origin: new URL(page.url()).origin },
    data: { shopId: SHOP, bannerType: "menuBoard", sizes: { square: { header: { text: "남의 가게" } } } },
  });
  expect(save.status()).toBe(403);
  // 자기 가게는 이름이 비어 있어서 안내만
  await page.goto("/dashboard/banners");
  await expect(page.getByText("가게 이름부터 넣어 주세요")).toBeVisible();
});

test("배너 주소 검사: 없는 종류·크기는 404, 로그인 안 하면 401", async ({ page, request }) => {
  expect((await request.get(`/api/banner/${SHOP}/menuBoard/square`)).status()).toBe(401);
  await login(page, "owner@example.com");
  expect((await page.request.get(`/api/banner/${SHOP}/poster/square`)).status()).toBe(404);
  expect((await page.request.get(`/api/banner/${SHOP}/event/huge?target=e1`)).status()).toBe(404);
  const download = await page.request.get(`/api/banner/${SHOP}/menuBoard/portrait?download=1`);
  expect(download.status()).toBe(200);
  expect(download.headers()["content-type"]).toBe("image/png");
  expect(download.headers()["cache-control"]).toBe("private, no-store");
  expect(download.headers()["content-disposition"]).toContain("attachment");
});

test("매니저: 라이트 가게 배너는 보기만 (저장은 403)", async ({ page }) => {
  await login(page, "manager@example.com");
  expect((await page.request.get(`/api/banner/${SHOP}/menuBoard/square`)).status()).toBe(200);
  const save = await page.request.post("/api/banner/copy", {
    headers: { Origin: new URL(page.url()).origin },
    data: { shopId: SHOP, bannerType: "menuBoard", sizes: {} },
  });
  expect(save.status()).toBe(403);
  expect((await save.json()).code).toBe("plan_not_allowed");
});
