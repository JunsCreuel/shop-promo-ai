import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * 모듈 A (AI 엔진) API 테스트. seed 계정으로 로그인한 브라우저의 쿠키로 /api/ai/* 를 부른다.
 * AI 는 mock 모드 (키 없음). x-ai-mock-inject 헤더는 개발 서버(mock)에서만 받는다.
 * 생성은 횟수가 넉넉한 P2(칸 다시 만들기)로 한 번만 한다.
 */

const PASSWORD = "password123";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(PASSWORD);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/(dashboard|admin)/);
}

function postAi(request: APIRequestContext, baseURL: string, path: string, data: unknown, headers: Record<string, string> = {}) {
  return request.post(path, { data, headers: { Origin: baseURL, ...headers } });
}

test.describe("AI API 권한·요금제", () => {
  test("로그인하지 않으면 401 (AiResult 실패 모양)", async ({ request, baseURL }) => {
    const res = await postAi(request, baseURL!, "/api/ai/landing", { shopId: "example-shop" });
    expect(res.status()).toBe(401);
    expect(await res.json()).toMatchObject({ ok: false, reason: "unauthorized", remaining: null });
  });

  test("다른 원장님의 가게는 403 (생성·남은 횟수 모두)", async ({ page, baseURL }) => {
    await login(page, "owner2@example.com");
    const res = await postAi(page.request, baseURL!, "/api/ai/landing", { shopId: "example-shop" });
    expect(res.status()).toBe(403);
    expect(await res.json()).toMatchObject({ ok: false, reason: "forbidden" });
    const quota = await page.request.get("/api/ai/quota?shopId=example-shop");
    expect(quota.status()).toBe(403);
  });

  test("결제 전 가게는 403 subscription_inactive", async ({ page, baseURL }) => {
    await login(page, "owner2@example.com");
    const res = await postAi(page.request, baseURL!, "/api/ai/landing", { shopId: "empty-shop" });
    expect(res.status()).toBe(403);
    expect(await res.json()).toMatchObject({ reason: "subscription_inactive", message: expect.stringContaining("결제 후") });
  });

  test("라이트 원장님의 인스타그램 글은 403 plan_not_allowed (요금제 안내)", async ({ page, baseURL }) => {
    await login(page, "owner@example.com");
    const res = await postAi(page.request, baseURL!, "/api/ai/instagram", { shopId: "example-shop", topic: "seasonalTip" });
    expect(res.status()).toBe(403);
    expect(await res.json()).toMatchObject({ reason: "plan_not_allowed", message: expect.stringContaining("스탠다드 요금제부터") });
  });

  test("매니저는 프리미엄 가게만 대신 만든다", async ({ page, baseURL }) => {
    await login(page, "manager@example.com");
    const res = await postAi(page.request, baseURL!, "/api/ai/landing", { shopId: "example-shop" });
    expect(res.status()).toBe(403);
    expect(await res.json()).toMatchObject({ reason: "plan_not_allowed" });
  });

  test("다른 사이트에서 보낸 요청은 403, 잘못된 입력은 400", async ({ page, baseURL }) => {
    await login(page, "owner@example.com");
    const cross = await page.request.post("/api/ai/landing", { data: { shopId: "example-shop" }, headers: { Origin: "https://evil.example" } });
    expect(cross.status()).toBe(403);
    const bad = await postAi(page.request, baseURL!, "/api/ai/landing", { shopId: "../other" });
    expect(bad.status()).toBe(400);
    expect(await bad.json()).toMatchObject({ ok: false, reason: "invalid_request" });
  });
});

test.describe("AI API 생성 (mock)", () => {
  test("남은 횟수 → 칸 다시 만들기(검사 위반 넣기 → 자동 재생성) → 남은 횟수가 1 줄어든다", async ({ page, baseURL }) => {
    await login(page, "owner@example.com");
    const before = await page.request.get("/api/ai/quota?shopId=example-shop");
    expect(before.status()).toBe(200);
    const summary = (await before.json()).data;
    expect(summary).toMatchObject({ shopId: "example-shop", plan: "lite", placeholder: true, manager: [] });
    const p2Before = summary.owner.find((i: { feature: string }) => i.feature === "P2");

    const res = await postAi(
      page.request,
      baseURL!,
      "/api/ai/slot",
      { shopId: "example-shop", surface: "landing", slotId: "hero.headline", currentText: "성수동 골목 안 조용한 관리실", ownerRequest: "가격을 크게 써 줘" },
      { "x-ai-mock-inject": "number" },
    );
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, mode: "mock" });
    expect(body.data.candidates).toHaveLength(3);
    for (const c of body.data.candidates) expect(c).not.toMatch(/[0-9%]/);
    expect(body.data.notApplied).toContain("원장님");
    expect(body.generationId).toBeTruthy();
    expect(body.remaining).toMatchObject({ feature: "P2", remaining: p2Before.remaining - 1 });

    const after = (await (await page.request.get("/api/ai/quota?shopId=example-shop")).json()).data;
    expect(after.owner.find((i: { feature: string }) => i.feature === "P2").used).toBe(p2Before.used + 1);
  });
});
