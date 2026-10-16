import { expect, test, type Page } from "@playwright/test";

/**
 * 매니저 화면 (모듈 G) 화면·API 테스트.
 * - 원장님은 모든 /api/admin 라우트에서 403 (자기 가게라도), 관리자 화면에 못 들어감
 * - 매니저: 가게 목록 찾기 → 상세 → 메모 저장, 방문 기록 쓰기·할 일 체크·고치기·지우기
 * - 월간 계획(P7)·리포트(P8): 프리미엄만, AI(mock)로 만들기 → 확정·확인 완료 → 복사 → 보냄
 *
 * 시험용 가게는 "modg-e2e-" 로 시작하는 id 로 Firestore 에뮬레이터에 직접 만들고, 끝나면 지운다.
 * (seed 데이터는 바꾸지 않는다. 매니저·원장님 계정은 로그아웃하지 않는다 — 다른 테스트의 세션이 끊기므로)
 */

const FIRESTORE = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}/v1/projects/demo-shop-promo/databases/(default)/documents`;
const ADMIN_HEADERS = { Authorization: "Bearer owner", "Content-Type": "application/json" };
const RUN = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const PREMIUM_ID = `modg-e2e-${RUN}-p`;
const LITE_ID = `modg-e2e-${RUN}-l`;
const OWNER_UID = `modg-e2e-${RUN}-owner`;
const PREMIUM_NAME = `모듈G 시험 프리미엄 ${RUN}`;

// ── Firestore 에뮬레이터 REST 도우미 ──
type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
function encode(v: Json): unknown {
  if (v === null) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)])) } };
  return { stringValue: v };
}
async function putDoc(path: string, data: Record<string, Json>) {
  const res = await fetch(`${FIRESTORE}/${path}`, {
    method: "PATCH",
    headers: ADMIN_HEADERS,
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)])) }),
  });
  expect(res.ok, `putDoc ${path}`).toBe(true);
}
async function deleteDoc(name: string) {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080"}/v1/${name}`, { method: "DELETE", headers: ADMIN_HEADERS });
}
/** 최상위 컬렉션에서 shopId 가 같은 문서 이름들 */
async function docsWhereShop(collection: string, shopId: string): Promise<string[]> {
  const res = await fetch(`${FIRESTORE}:runQuery`, {
    method: "POST",
    headers: ADMIN_HEADERS,
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        where: { fieldFilter: { field: { fieldPath: "shopId" }, op: "EQUAL", value: { stringValue: shopId } } },
      },
    }),
  });
  const rows = (await res.json()) as Array<{ document?: { name: string } }>;
  return rows.flatMap((r) => (r.document ? [r.document.name] : []));
}
async function subDocs(path: string): Promise<string[]> {
  const res = await fetch(`${FIRESTORE}/${path}?pageSize=300`, { headers: ADMIN_HEADERS });
  const json = (await res.json()) as { documents?: Array<{ name: string }> };
  return (json.documents ?? []).map((d) => d.name);
}
async function removeShop(shopId: string) {
  const names = [
    ...(await subDocs(`shops/${shopId}/monthly`)),
    ...(await subDocs(`shops/${shopId}/generations`)),
    ...(await docsWhereShop("visits", shopId)),
    ...(await docsWhereShop("aiUsage", shopId)),
    ...(await docsWhereShop("adminAudit", shopId)),
  ];
  for (const name of names) await deleteDoc(name);
  for (const path of [`shops/${shopId}`, `subscriptions/${shopId}`]) await deleteDoc(`projects/demo-shop-promo/databases/(default)/documents/${path}`);
}

// ── 로그인 ──
async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill("password123");
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/(dashboard|admin)/);
}
const sameOrigin = (page: Page) => ({ Origin: new URL(page.url()).origin });

test.beforeAll(async () => {
  const now = new Date().toISOString();
  await putDoc(`users/${OWNER_UID}`, { role: "owner", name: "모듈지", email: `${OWNER_UID}@example.com`, phone: "010-0000-0777", createdAt: now });
  await putDoc(`shops/${PREMIUM_ID}`, {
    ownerUid: OWNER_UID,
    name: PREMIUM_NAME,
    plan: "premium",
    status: "draft",
    menus: [{ id: "m1", name: "수분 관리", description: "수분을 채우는 관리", isSignature: true, price: 70000, durationMin: 60, order: 1 }],
    photos: [{ id: "p1", kind: "interior", role: "hero", note: "창가 관리 베드", storagePath: `shops/${PREMIUM_ID}/photos/p1.jpg`, url: "http://127.0.0.1/p1.jpg", order: 1 }],
    managerMemo: "",
    ownerMemo: "원장님 메모",
    createdAt: now,
    updatedAt: now,
  });
  await putDoc(`subscriptions/${PREMIUM_ID}`, { shopId: PREMIUM_ID, plan: "premium", status: "manual", provider: "manual", note: "", createdAt: now, updatedAt: now });
  await putDoc(`shops/${LITE_ID}`, { ownerUid: OWNER_UID, name: `모듈G 시험 라이트 ${RUN}`, plan: "lite", status: "draft", createdAt: now, updatedAt: now });
});

test.afterAll(async () => {
  await removeShop(PREMIUM_ID);
  await removeShop(LITE_ID);
  await deleteDoc(`projects/demo-shop-promo/databases/(default)/documents/users/${OWNER_UID}`);
});

test("원장님은 모든 /api/admin 라우트에서 403 (자기 가게라도), 관리자 화면에 못 들어간다", async ({ page }) => {
  await login(page, "owner@example.com");
  const headers = { ...sameOrigin(page), "Content-Type": "application/json" };
  const base = "/api/admin/shops/example-shop";
  const calls = [
    page.request.put(`${base}/memo`, { headers, data: { managerMemo: "x" } }),
    page.request.get(`${base}/visits`),
    page.request.post(`${base}/visits`, { headers, data: {} }),
    page.request.patch(`${base}/visits/v1`, { headers, data: { notes: "x" } }),
    page.request.delete(`${base}/visits/v1`, { headers }),
    page.request.get(`${base}/monthly/2026-10`),
    page.request.patch(`${base}/monthly/2026-10`, { headers, data: { managerNotes: "x" } }),
    page.request.post(`${base}/monthly/2026-10/plan`, { headers, data: { generationId: "g" } }),
    page.request.put(`${base}/monthly/2026-10/plan`, { headers, data: {} }),
    page.request.post(`${base}/monthly/2026-10/report`, { headers, data: { generationId: "g" } }),
    page.request.put(`${base}/monthly/2026-10/report`, { headers, data: {} }),
  ];
  for (const res of await Promise.all(calls)) {
    expect(res.status()).toBe(403);
    expect(await res.json()).toMatchObject({ ok: false, code: "forbidden" });
  }
  await page.goto(`/admin/shops/example-shop`);
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("로그인하지 않으면 /api/admin 은 401", async ({ request }) => {
  const res = await request.get(`/api/admin/shops/${PREMIUM_ID}/visits`);
  expect(res.status()).toBe(401);
});

test("매니저: 가게 목록에서 찾기 → 상세 → 매니저 메모 저장", async ({ page }) => {
  await login(page, "manager@example.com");
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText("생성 횟수는 아직 임시 한도예요")).toBeVisible();

  await page.getByLabel("가게 찾기").fill(RUN);
  const rows = page.getByTestId("admin-shop-row").filter({ visible: true });
  await expect(rows).toHaveCount(2);
  await page.getByLabel("요금제").selectOption("premium");
  await expect(rows).toHaveCount(1);
  await rows.first().click();

  await expect(page).toHaveURL(new RegExp(`/admin/shops/${PREMIUM_ID}$`));
  await expect(page.getByTestId("admin-shop-name")).toHaveText(PREMIUM_NAME);
  await expect(page.getByText("모듈지 원장님", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "대신 수정하기" }).first()).toBeVisible();
  // 원장님 메모는 관리자 화면에도 보내지 않는다
  await expect(page.getByText("원장님 메모")).toHaveCount(0);

  const memo = page.getByLabel("매니저 메모", { exact: true });
  await memo.fill("계좌이체 확인함 (e2e)");
  await page.getByRole("button", { name: "메모 저장" }).click();
  await expect(page.getByText("메모를 저장했어요")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("매니저 메모", { exact: true })).toHaveValue("계좌이체 확인함 (e2e)");
  await expect(page.getByText("매니저 메모 수정")).toBeVisible(); // 작업 기록
});

test("매니저: 라이트 가게는 대신 수정·방문 기록·월간 계획을 쓸 수 없다", async ({ page }) => {
  await login(page, "manager@example.com");
  await page.goto(`/admin/shops/${LITE_ID}`);
  await expect(page.getByText("이 가게는 보기만 할 수 있어요")).toBeVisible();
  await page.goto(`/admin/shops/${LITE_ID}/visits`);
  await expect(page.getByText("방문 기록은 프리미엄 가게에서만 남길 수 있어요")).toBeVisible();
  await expect(page.getByRole("button", { name: "방문 기록 추가" })).toHaveCount(0);
  await page.goto(`/admin/shops/${LITE_ID}/monthly`);
  await expect(page.getByText("프리미엄 가게에서만 쓸 수 있어요")).toBeVisible();

  const res = await page.request.post(`/api/admin/shops/${LITE_ID}/visits`, {
    headers: { ...sameOrigin(page), "Content-Type": "application/json" },
    data: {
      date: "2026-10-16",
      notes: "",
      visitNotes: { atmosphere: "", signature: "", ownerConcerns: "", monthSchedule: "", photosTaken: [], placeCheck: "", instagramCheck: "", other: "" },
      todo: [],
      nextVisitAt: null,
    },
  });
  expect(res.status()).toBe(403);
  expect(await res.json()).toMatchObject({ code: "plan_not_allowed" });
});

test("매니저: 방문 기록 쓰기 → 할 일 체크 → 고치기 → 지우기", async ({ page }) => {
  await login(page, "manager@example.com");
  await page.goto(`/admin/shops/${PREMIUM_ID}/visits`);
  await page.getByRole("button", { name: "방문 기록 추가" }).click();
  await page.getByLabel("방문 메모", { exact: true }).fill("첫 방문 점검 (e2e)");
  await page.getByLabel("원장님 고민").fill("평일 낮 시간이 비는 편");
  await page.getByLabel("이번 달 휴무·행사·바쁜 시기").fill("마지막 주 월요일 휴무");
  await page.getByLabel("실내 · 창가 관리 베드").check();
  await page.getByRole("button", { name: "할 일 추가" }).click();
  await page.getByLabel("할 일 1", { exact: true }).fill("플레이스 대표 사진 교체");
  await page.getByRole("button", { name: "방문 기록 저장" }).click();
  await expect(page.getByText("방문 기록을 남겼어요")).toBeVisible();

  const item = page.getByTestId("visit-item").first();
  await expect(item.getByText("첫 방문 점검 (e2e)")).toBeVisible();
  const todo = item.getByRole("checkbox", { name: "플레이스 대표 사진 교체" });
  // 체크는 바로 저장된다 (저장 응답을 기다린 뒤 새로고침)
  await Promise.all([
    page.waitForResponse((r) => r.url().includes(`/api/admin/shops/${PREMIUM_ID}/visits/`) && r.request().method() === "PATCH" && r.ok()),
    todo.check(),
  ]);
  await page.reload();
  await expect(page.getByTestId("visit-item").first().getByRole("checkbox", { name: "플레이스 대표 사진 교체" })).toBeChecked();

  await page.getByTestId("visit-item").first().getByRole("button", { name: /고치기/ }).click();
  await page.getByLabel("방문 메모", { exact: true }).fill("고친 방문 메모 (e2e)");
  await page.getByRole("button", { name: "고친 내용 저장" }).click();
  await expect(page.getByText("고친 방문 메모 (e2e)")).toBeVisible();

  // 다른 가게 주소로는 이 방문 기록을 고칠 수 없다
  const list = await (await page.request.get(`/api/admin/shops/${PREMIUM_ID}/visits`)).json();
  const visitId = list.visits[0].id as string;
  const cross = await page.request.patch(`/api/admin/shops/${LITE_ID}/visits/${visitId}`, {
    headers: { ...sameOrigin(page), "Content-Type": "application/json" },
    data: { notes: "x" },
  });
  expect([403, 404]).toContain(cross.status());
  const crossDelete = await page.request.delete(`/api/admin/shops/${LITE_ID}/visits/${visitId}`, { headers: sameOrigin(page) });
  expect(crossDelete.status()).toBe(404);

  await page.getByTestId("visit-item").first().getByRole("button", { name: /지우기/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "지우기" }).click();
  await expect(page.getByText("방문 기록을 지웠어요")).toBeVisible();
  await expect(page.getByTestId("visit-item")).toHaveCount(0);
});

test("매니저: 월간 계획(P7) 만들기 → 확정, 리포트(P8) 만들기 → 확인 완료 → 복사 → 보냄", async ({ page }) => {
  await login(page, "manager@example.com");
  // 계획에 쓸 방문 기록을 API 로 하나 남긴다
  const created = await page.request.post(`/api/admin/shops/${PREMIUM_ID}/visits`, {
    headers: { ...sameOrigin(page), "Content-Type": "application/json" },
    data: {
      date: new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10),
      notes: "월간 계획용 방문",
      visitNotes: {
        atmosphere: "따뜻한 조명",
        signature: "수분 관리",
        ownerConcerns: "평일 낮 시간이 비는 편",
        monthSchedule: "마지막 주 월요일 휴무",
        photosTaken: [{ id: "p1", note: "창가" }],
        placeCheck: "대표 사진이 오래됨",
        instagramCheck: "프로필 링크 없음",
        other: "",
      },
      todo: [],
      nextVisitAt: null,
    },
  });
  expect(created.ok()).toBe(true);

  await page.goto(`/admin/shops/${PREMIUM_ID}/monthly`);
  await page.getByLabel("지난달 성과 메모 (선택)").fill("지난달 첫 방문 손님 3명");
  await page.getByRole("button", { name: "계획 만들기" }).click();
  await expect(page.getByText("이번 달 계획 초안을 만들었어요")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("이번 달 목표")).toBeVisible();
  await expect(page.getByText("1주차").first()).toBeVisible();

  await page.getByRole("button", { name: "이대로 확정" }).click();
  await expect(page.getByText("계획을 확정했어요")).toBeVisible();
  await page.reload();
  await expect(page.getByText("확정", { exact: true })).toBeVisible();

  await page.getByLabel("매니저 메모").fill("대표 사진을 새로 찍어 바꿔 드렸어요.");
  await page.getByRole("button", { name: "리포트 만들기" }).click();
  await expect(page.getByText("리포트 초안을 만들었어요", { exact: false })).toBeVisible({ timeout: 30_000 });
  const message = page.getByLabel("카카오톡으로 보낼 글");
  await expect(message).not.toHaveValue("");
  await expect(page.getByRole("button", { name: "카톡용 복사" })).toHaveCount(0);

  await message.fill("원장님, 안녕하세요.\n이번 달 정리해서 보내 드려요.");
  await page.getByRole("button", { name: "확인 완료" }).click();
  await expect(page.getByText("확인 완료! 이제 복사해서 보내 주세요")).toBeVisible();
  await expect(page.getByRole("button", { name: "카톡용 복사" })).toBeVisible();
  await page.getByRole("button", { name: "보냈어요" }).click();
  await expect(page.getByText("보냄으로 표시했어요")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("카카오톡으로 보낼 글")).toHaveValue("원장님, 안녕하세요.\n이번 달 정리해서 보내 드려요.");
});
