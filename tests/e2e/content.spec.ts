import { expect, test, type Page } from "@playwright/test";
import { getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { shopSchema } from "../../src/lib/types/shop";
import { subscriptionSchema } from "../../src/lib/types/subscription";

/**
 * 모듈 E (SNS·플레이스 글) 화면·API 테스트.
 *
 * 예시 데이터(seed)의 생성 횟수를 쓰지 않도록, 이 테스트만 쓰는 계정·가게(modE-…)를 에뮬레이터에 직접 만든다.
 * (시작할 때마다 이 가게들의 글·생성 기록·AI 사용 기록을 지워서 횟수가 모자라지 않게 한다. 다른 데이터는 건드리지 않는다.)
 * AI 는 mock 모드.
 */

const PASSWORD = "password123";
const PROJECT_ID = "demo-shop-promo";
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
process.env.METADATA_SERVER_DETECTION ??= "none";

const STANDARD = { uid: "modE-standard-owner", email: "mode-standard@example.com", shopId: "modE-standard-shop", plan: "standard" as const };
const LITE = { uid: "modE-lite-owner", email: "mode-lite@example.com", shopId: "modE-lite-shop", plan: "lite" as const };

function adminApp(): App {
  // 에뮬레이터에 붙을 때는 자격 증명 없이 projectId 만 있으면 된다
  return getApps().find((a) => a.name === "modE") ?? initializeApp({ projectId: PROJECT_ID }, "modE");
}

async function deleteAll(query: FirebaseFirestore.Query) {
  const snap = await query.get();
  await Promise.all(snap.docs.map((d) => d.ref.delete()));
}

async function setupAccount(account: typeof STANDARD | typeof LITE, name: string) {
  const app = adminApp();
  const auth = getAuth(app);
  const db = getFirestore(app);
  await auth.getUser(account.uid).catch(() =>
    auth.createUser({ uid: account.uid, email: account.email, password: PASSWORD, displayName: name, emailVerified: true }),
  );
  const now = new Date().toISOString();
  await db.collection("users").doc(account.uid).set({ uid: account.uid, role: "owner", name, email: account.email, phone: "", createdAt: now });

  const today = now.slice(0, 10);
  const end = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const shop = shopSchema.parse({
    id: account.shopId,
    ownerUid: account.uid,
    plan: account.plan,
    name: account.plan === "standard" ? "모듈이 스탠다드 피부관리실" : "모듈이 라이트 피부관리실",
    category: "피부관리실",
    region: { city: "서울", district: "성동구", neighborhood: "성수동", station: "성수역", stationExit: "3번 출구", searchNames: ["서울숲"] },
    intro: "성수동 골목 안에 있는 작은 피부관리실입니다. 원장이 상담부터 관리까지 직접 진행해요.",
    strengths: ["원장 1인 관리", "관리 전 상담"],
    menus: [
      { id: "m1", name: "수분 진정 관리", description: "건조한 피부에 수분을 채우는 관리예요.", isSignature: true, price: 70000, durationMin: 60, order: 1 },
      { id: "m2", name: "원데이 관리", description: "", price: 50000, order: 2 },
    ],
    events: [
      {
        id: "e1",
        title: "첫 방문 이벤트",
        benefitText: "첫 방문 20% 할인",
        conditions: "1인 1회, 다른 이벤트와 중복 적용 불가",
        target: "첫 방문 손님",
        startDate: today,
        endDate: end,
        active: true,
        benefitType: "discount",
      },
    ],
    hours: { text: "평일 10:00~21:00", summary: "평일 저녁까지 운영" },
    booking: { channel: "naverBooking", url: "https://example.com/booking" },
    mood: "차분한",
    ownerMemo: "모듈 E 테스트 메모 — 화면에 나오면 안 됨",
    managerMemo: "모듈 E 매니저 메모 — 화면에 나오면 안 됨",
    createdAt: now,
    updatedAt: now,
  });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, ...shopDoc } = shop;
  await db.collection("shops").doc(account.shopId).set(shopDoc);
  const sub = subscriptionSchema.parse({ shopId: account.shopId, plan: account.plan, status: "manual", provider: "manual", note: "모듈 E 테스트", createdAt: now, updatedAt: now });
  await db.collection("subscriptions").doc(account.shopId).set(sub);

  // 이 테스트 가게의 지난 기록 지우기 (횟수가 모자라지 않게)
  const shopRef = db.collection("shops").doc(account.shopId);
  await deleteAll(shopRef.collection("posts"));
  await deleteAll(shopRef.collection("generations"));
  await deleteAll(db.collection("aiUsage").where("shopId", "==", account.shopId));
}

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(PASSWORD);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/(dashboard|admin)/);
}

test.beforeAll(async () => {
  await setupAccount(STANDARD, "모듈이");
  await setupAccount(LITE, "라이트원장");
});

test.describe("SNS·플레이스 글 화면", () => {
  test("스탠다드: 이벤트 홍보 글 만들기 → 혜택·기간이 데이터 그대로 붙은 캡션 복사 → 초안 저장 → 올렸어요 → 지우기", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
    await login(page, STANDARD.email);
    await page.goto("/dashboard/content/instagram");
    await expect(page.getByRole("heading", { name: "인스타그램 게시물" })).toBeVisible();
    // 설명 없는 메뉴는 고를 수 없다
    await page.getByText("메뉴 소개", { exact: true }).click();
    await expect(page.locator("option", { hasText: "원데이 관리 (설명 없음)" })).toBeDisabled();

    await page.getByText("이벤트 홍보", { exact: true }).click();
    await page.getByTestId("generate-button").click();
    const caption = page.getByTestId("instagram-caption-text");
    await expect(caption).toContainText("첫 방문 20% 할인", { timeout: 60_000 });
    await expect(caption).toContainText("1인 1회");
    await expect(caption).toContainText("#");
    await expect(page.getByTestId("quota-badge").first()).toContainText("11");

    // 복사한 글: 문단 사이 빈 줄 하나, 줄 끝 공백·제어 문자 없음
    await page.getByRole("button", { name: "캡션 복사" }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain("첫 방문 20% 할인");
    expect(copied).not.toMatch(/\n{3,}| \n|\r/);

    // 고친 글이 캡션에 바로 반영
    await page.getByLabel("첫 줄").fill("모듈이 테스트 첫 줄");
    await expect(caption).toContainText("모듈이 테스트 첫 줄");

    await page.getByTestId("save-draft").click();
    await expect(page.getByText("초안을 저장했어요")).toBeVisible();
    const item = page.getByTestId("draft-item").filter({ hasText: "모듈이 테스트 첫 줄" });
    await expect(item).toHaveCount(1);

    await item.getByRole("button", { name: /모듈이 테스트 첫 줄/ }).click();
    await item.getByRole("button", { name: "올렸어요" }).click();
    await expect(item.getByText("올렸어요").first()).toBeVisible();

    // 새로 고쳐도 남아 있고, 메모는 화면에 없다
    await page.reload();
    await expect(page.getByTestId("draft-item").filter({ hasText: "모듈이 테스트 첫 줄" })).toHaveCount(1);
    await expect(page.locator("body")).not.toContainText("화면에 나오면 안 됨");

    const again = page.getByTestId("draft-item").filter({ hasText: "모듈이 테스트 첫 줄" });
    await again.getByRole("button", { name: /모듈이 테스트 첫 줄/ }).click();
    await again.getByRole("button", { name: "지우기" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "지우기" }).click();
    await expect(page.getByTestId("draft-item").filter({ hasText: "모듈이 테스트 첫 줄" })).toHaveCount(0);
  });

  test("스탠다드: 리뷰를 붙여 넣으면 답글 후보 2개, 고른 답글 복사·저장", async ({ page }) => {
    await login(page, STANDARD.email);
    await page.goto("/dashboard/content/reviews");
    await page.getByLabel(/손님 리뷰/).fill("원장님이 꼼꼼하게 상담해 주셔서 편하게 받았어요.");
    await page.getByTestId("generate-button").click();
    const candidates = page.getByTestId("reply-candidates").locator("input[type=radio]");
    await expect(candidates).toHaveCount(2, { timeout: 60_000 });
    await expect(page.getByTestId("reply-copy-text")).not.toBeEmpty();
    await page.getByTestId("save-draft").click();
    await expect(page.getByText("초안을 저장했어요")).toBeVisible();
    await expect(page.getByTestId("draft-item")).toHaveCount(1);
  });

  test("이번 달 올릴 거리에서 넘어오면 주제·메뉴·요청이 미리 채워진다", async ({ page }) => {
    await login(page, STANDARD.email);
    await page.goto(`/dashboard/content/instagram?topic=menuSpotlight&menuId=m1&request=${encodeURIComponent("대표 관리를 소개해요")}`);
    await expect(page.getByTestId("topic-picker").getByRole("radio", { name: /메뉴 소개/ })).toBeChecked();
    await expect(page.getByLabel("소개할 메뉴")).toHaveValue("m1");
    await expect(page.getByLabel("원하는 점 (선택)")).toHaveValue("대표 관리를 소개해요");
    // 이상한 값은 무시한다
    await page.goto(`/dashboard/content/instagram?topic=hack&menuId=${encodeURIComponent("../x")}`);
    await expect(page.getByTestId("topic-picker").getByRole("radio", { checked: true })).toHaveCount(0);
  });

  test("라이트: 인스타그램·이벤트 제안은 잠김 안내와 요금제 링크, 플레이스 글은 쓸 수 있다", async ({ page }) => {
    await login(page, LITE.email);
    await page.goto("/dashboard/content");
    await expect(page.getByTestId("content-features")).toContainText("스탠다드부터");
    await page.goto("/dashboard/content/instagram");
    await expect(page.getByTestId("feature-locked")).toContainText("스탠다드 요금제부터");
    await expect(page.getByRole("link", { name: "요금제 비교하기" })).toHaveAttribute("href", "/dashboard/billing");
    await page.goto("/dashboard/content/events");
    await expect(page.getByTestId("feature-locked")).toBeVisible();
    await page.goto("/dashboard/content/place");
    await expect(page.getByTestId("generate-button").first()).toBeEnabled();
  });
});

test.describe("글 초안 API (/api/posts) 가게 사이 격리", () => {
  const instagramContent = { topic: "seasonalTip", hook: "첫 줄", body: "본문", hashtags: ["성수피부관리"] };

  test("로그인하지 않으면 401", async ({ request }) => {
    const res = await request.get(`/api/posts?shopId=${STANDARD.shopId}`);
    expect(res.status()).toBe(401);
  });

  test("다른 원장님의 가게 글은 보기·저장·고치기·지우기 모두 403", async ({ page, baseURL }) => {
    // 스탠다드 원장님이 글 하나를 만든다
    await login(page, STANDARD.email);
    const created = await page.request.post("/api/posts", {
      data: { shopId: STANDARD.shopId, kind: "instagram", content: instagramContent },
      headers: { Origin: baseURL! },
    });
    expect(created.status()).toBe(200);
    const postId = (await created.json()).post.id as string;
    expect(JSON.stringify(await created.json())).not.toContain("createdByUid");

    // 라이트 원장님(다른 가게)으로 바꿔 로그인
    await page.context().clearCookies();
    await login(page, LITE.email);
    const headers = { Origin: baseURL! };
    expect((await page.request.get(`/api/posts?shopId=${STANDARD.shopId}`)).status()).toBe(403);
    expect((await page.request.post("/api/posts", { data: { shopId: STANDARD.shopId, kind: "placeIntro", content: { introText: "소개" } }, headers })).status()).toBe(403);
    expect((await page.request.patch(`/api/posts/${postId}`, { data: { shopId: STANDARD.shopId, status: "posted" }, headers })).status()).toBe(403);
    expect((await page.request.delete(`/api/posts/${postId}?shopId=${STANDARD.shopId}`, { headers })).status()).toBe(403);
    // 내 가게 id 에 남의 글 id 를 넣어도 내 가게 안에서만 찾는다
    expect((await page.request.patch(`/api/posts/${postId}`, { data: { shopId: LITE.shopId, status: "posted" }, headers })).status()).toBe(404);
  });

  test("요금제에 없는 글은 서버가 막는다 (라이트의 인스타그램), 다른 사이트 요청도 거절", async ({ page, baseURL }) => {
    await login(page, LITE.email);
    const res = await page.request.post("/api/posts", {
      data: { shopId: LITE.shopId, kind: "instagram", content: instagramContent },
      headers: { Origin: baseURL! },
    });
    expect(res.status()).toBe(403);
    expect(await res.json()).toMatchObject({ ok: false, code: "plan_not_allowed" });

    const place = await page.request.post("/api/posts", {
      data: { shopId: LITE.shopId, kind: "placeIntro", content: { introText: "소개글", placeKeywords: ["성수 피부관리"] } },
      headers: { Origin: baseURL! },
    });
    expect(place.status()).toBe(200);
    const postId = (await place.json()).post.id as string;

    const cross = await page.request.delete(`/api/posts/${postId}?shopId=${LITE.shopId}`, { headers: { Origin: "https://evil.example" } });
    expect(cross.status()).toBe(403);
    const noJson = await page.request.post("/api/posts", { data: "x", headers: { Origin: baseURL!, "Content-Type": "text/plain" } });
    expect(noJson.status()).toBe(415);
    const ok = await page.request.delete(`/api/posts/${postId}?shopId=${LITE.shopId}`, { headers: { Origin: baseURL! } });
    expect(ok.status()).toBe(200);
  });

  test("매니저는 프리미엄 가게만 대신 저장한다 (스탠다드 가게는 403)", async ({ page, baseURL }) => {
    await login(page, "manager@example.com");
    const res = await page.request.post("/api/posts", {
      data: { shopId: STANDARD.shopId, kind: "instagram", content: instagramContent },
      headers: { Origin: baseURL! },
    });
    expect(res.status()).toBe(403);
    // 보기는 된다 (관리자 화면용)
    expect((await page.request.get(`/api/posts?shopId=${STANDARD.shopId}`)).status()).toBe(200);
  });

  test("매니저가 프리미엄 가게를 대신 다루면 같은 화면이 열린다", async ({ page, baseURL }) => {
    await login(page, "manager@example.com");
    const acting = await page.request.post("/api/auth/acting-shop", { data: { shopId: "premium-shop" }, headers: { Origin: baseURL! } });
    expect(acting.status()).toBe(200);
    await page.goto("/dashboard/content/instagram");
    await expect(page.getByTestId("shell-shop-name")).toHaveText("예시 프리미엄 에스테틱");
    await expect(page.getByTestId("topic-picker")).toBeVisible();
  });
});
