import { expect, test } from "@playwright/test";

/**
 * 손님용 가게 페이지 /s/[slug] 화면 테스트.
 * - 예시 데이터(scripts/seed.ts)는 읽기만 한다.
 */

test.describe("손님용 가게 페이지 /s/[slug]", () => {
  test("공개 중인 가게: 문구·가격·지도·예약 링크가 보이고 메모는 없다", async ({ page }) => {
    const res = await page.goto("/s/example-skin");
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle("예시 피부관리실");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "성수동 골목 안 조용한 관리실",
    );
    await expect(page.getByText("70,000원")).toBeVisible();
    await expect(page.getByText("1시간").first()).toBeVisible();
    await expect(page.getByText("첫 방문 20% 할인")).toBeVisible();
    await expect(page.getByRole("link", { name: /네이버 지도에서 보기/ })).toHaveAttribute(
      "href",
      /^https:\/\/map\.naver\.com\//,
    );
    await expect(page.getByRole("link", { name: /네이버 예약하기/ }).first()).toHaveAttribute(
      "href",
      "https://example.com/booking",
    );
    const html = await page.content();
    expect(html).not.toContain("내부 메모");
    expect(html).not.toContain("매니저 메모");
    expect(html).not.toContain("seed-owner");
    expect(html).not.toContain("(확인 필요)");
    // 공유 미리보기 (Open Graph)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      "예시 피부관리실",
    );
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
