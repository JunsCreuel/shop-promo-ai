import { deflateSync } from "node:zlib";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * 가게 정보 입력 (모듈 B) 화면·API 테스트.
 * - 가게 없는 원장님: 가게 만들기 → 입력 화면
 * - 구역 저장(메뉴·가격) → 새로고침해도 남아 있음
 * - 사진 올리기(진짜 PNG) / 가짜 사진 거절
 * - 다른 원장님 가게는 못 고침, 요금제·주인은 못 바꿈, 다른 사이트 요청은 거절
 * - 매니저는 라이트 가게를 못 고침(대신 수정은 프리미엄만)
 *
 * 시험용 계정·가게는 "modb-e2e-" 로 시작하는 이메일로 새로 만든다 (seed 데이터는 바꾸지 않음).
 */

const AUTH_EMULATOR = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "127.0.0.1:9099"}`;
const PASSWORD = "password123";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByLabel("비밀번호").fill(PASSWORD);
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/(dashboard|admin)/);
}

/** Auth 에뮬레이터에 새 원장님 계정을 만든다 (가게 없음). */
async function signUpNewOwner(request: APIRequestContext): Promise<string> {
  const email = `modb-e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`;
  const res = await request.post(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`, {
    data: { email, password: PASSWORD, returnSecureToken: true },
  });
  expect(res.ok()).toBe(true);
  return email;
}

/** 다른 사이트가 아닌 "우리 화면"에서 보낸 요청처럼 Origin 을 붙인다. */
function sameOrigin(page: Page) {
  return { Origin: new URL(page.url()).origin };
}

// ── 진짜로 열리는 작은 PNG 만들기 (단색) ──
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function solidPng(width: number, height: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8bit
  ihdr[9] = 2; // RGB
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) row.set([0x4a, 0x7f, 0x6c], 1 + x * 3);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("tEXt", Buffer.from("Comment\0SECRET-LOCATION", "latin1")),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

test("가게 없는 원장님: 가게 만들기 → 메뉴 저장 → 사진 올리기", async ({ page, request }) => {
  const email = await signUpNewOwner(request);
  await login(page, email);
  await expect(page).toHaveURL(/\/dashboard\/shop$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("가게를 등록해 주세요");

  // 1) 가게 만들기: 이름을 넣으면 추천 주소가 채워지고 "쓸 수 있는 주소" 확인
  await page.getByLabel(/가게 이름/).fill("모드비 시험 피부관리실");
  await page.getByLabel("동네").fill("연남동");
  await expect(page.getByTestId("slug-ok")).toBeVisible();
  const slug = `modb-e2e-${Date.now().toString(36)}`;
  await page.getByLabel(/가게 주소/).fill(slug);
  await expect(page.getByTestId("slug-ok")).toBeVisible();
  await page.getByRole("button", { name: "가게 만들기" }).click();

  await expect(page.getByTestId("section-tab-basic")).toBeVisible();
  await expect(page.getByTestId("shell-shop-name")).toHaveText("모드비 시험 피부관리실");
  await expect(page.getByTestId("shop-public-url")).toContainText(`/s/${slug}`);
  await expect(page.getByTestId("missing-info")).toBeVisible();

  // 2) 메뉴·가격: 메뉴를 넣고 저장 → 새로고침해도 남아 있다
  await page.getByTestId("section-tab-menus").click();
  await page.getByRole("button", { name: "첫 메뉴 넣기" }).click();
  await page.getByLabel(/메뉴 이름/).fill("수분 진정 관리");
  await page.getByLabel("가격 (원)").fill("70000");
  await expect(page.getByLabel("가격 (원)")).toHaveValue("70,000");
  await page.getByLabel("소요 시간 (분)").fill("60");
  await expect(page.getByText("저장하지 않은 변경이 있어요")).toBeVisible();
  await page.getByRole("button", { name: "저장하기" }).filter({ visible: true }).click();
  await expect(page.getByTestId("save-status").filter({ visible: true })).toHaveText(/저장했어요/);

  await page.goto("/dashboard/shop?section=menus");
  await expect(page.getByLabel(/메뉴 이름/)).toHaveValue("수분 진정 관리");
  await expect(page.getByLabel("가격 (원)")).toHaveValue("70,000");

  // 3) 의료 표현 안내: 메뉴 이름에 "치료"가 있으면 바꿀 말을 알려 주고, 바꾸기 버튼으로 바꾼다
  await page.getByLabel(/메뉴 이름/).fill("여드름 치료 관리");
  await expect(page.getByText("의료 표현으로 오해될 수 있어요")).toBeVisible();
  await page.getByRole("button", { name: "바꾸기" }).click();
  await expect(page.getByLabel(/메뉴 이름/)).toHaveValue("트러블 피부 관리 관리");
  await page.getByRole("button", { name: "되돌리기" }).click();

  // 4) 사진 올리기 (진짜 PNG). 대표 사진으로 들어간다.
  await page.getByTestId("section-tab-photos").click();
  await page.getByTestId("photo-file-input").setInputFiles({ name: "room.png", mimeType: "image/png", buffer: solidPng(480, 360) });
  await expect(page.getByText("대표 사진", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("1번째 사진")).toBeVisible();
});

test("API: 가짜 사진·다른 사이트 요청·보호 필드 변경을 막는다", async ({ page, request }) => {
  const email = await signUpNewOwner(request);
  await login(page, email);
  const created = await page.request.post("/api/shop", {
    headers: sameOrigin(page),
    data: { name: "모드비 API 시험", category: "피부관리실", region: { city: "", district: "", neighborhood: "" }, slug: `modb-e2e-api-${Date.now().toString(36)}` },
  });
  expect(created.status()).toBe(200);
  const { shopId } = (await created.json()) as { shopId: string };

  // 가게는 한 명에 하나
  const again = await page.request.post("/api/shop", {
    headers: sameOrigin(page),
    data: { name: "두 번째", category: "피부관리실", region: { city: "", district: "", neighborhood: "" }, slug: `modb-e2e-api2-${Date.now().toString(36)}` },
  });
  expect(again.status()).toBe(409);

  // 요금제·주인·주소·공개 상태·매니저 메모는 구역 저장으로 바꿀 수 없다
  const memo = await page.request.patch("/api/shop/section", {
    headers: sameOrigin(page),
    data: { shopId, section: "memo", data: { ownerMemo: "메모", plan: "premium", ownerUid: "seed-owner", slug: "admin", status: "published", managerMemo: "x" }, plan: "premium" },
  });
  expect(memo.status()).toBe(200);
  const memoBody = await memo.json();
  expect(memoBody.shop).toMatchObject({ plan: "lite", status: "draft", memo: { ownerMemo: "메모" } });
  expect(JSON.stringify(memoBody)).not.toContain("managerMemo");
  expect(JSON.stringify(memoBody)).not.toContain("ownerUid");

  // 입력 검사: 칸별 한국어 오류
  const bad = await page.request.patch("/api/shop/section", {
    headers: sameOrigin(page),
    data: { shopId, section: "booking", data: { booking: { channel: "website", url: "javascript:alert(1)", phone: "" }, instagram: { handle: "", url: "" } } },
  });
  expect(bad.status()).toBe(400);
  expect((await bad.json()).fieldErrors["booking.url"]).toContain("https://");

  // 사진처럼 이름만 바꾼 SVG(스크립트 포함)는 거절
  const fake = await page.request.post(`/api/shop/photos?shopId=${shopId}`, {
    headers: sameOrigin(page),
    multipart: {
      kind: "interior",
      file: { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>') },
    },
  });
  expect(fake.status()).toBe(400);

  // 진짜 PNG 는 받되, 숨은 설명 글(tEXt)은 지우고 저장한다
  const real = await page.request.post(`/api/shop/photos?shopId=${shopId}`, {
    headers: sameOrigin(page),
    multipart: { kind: "interior", note: "창가 쪽 관리 베드", file: { name: "a.png", mimeType: "image/png", buffer: solidPng(400, 300) } },
  });
  expect(real.status()).toBe(200);
  const realBody = await real.json();
  const photoUrl: string = realBody.shop.photos.photos[0].url;
  const stored = Buffer.from(await (await request.get(photoUrl)).body());
  expect(stored.subarray(1, 4).toString("latin1")).toBe("PNG");
  expect(stored.includes(Buffer.from("SECRET-LOCATION"))).toBe(false);

  // 사진 지우기
  const removed = await page.request.delete("/api/shop/photos", { headers: sameOrigin(page), data: { shopId, photoId: realBody.photoId } });
  expect(removed.status()).toBe(200);
  expect((await removed.json()).shop.photos.photos).toHaveLength(0);

  // 다른 사이트에서 온 요청은 거절 (CSRF)
  const crossSite = await page.request.patch("/api/shop/section", {
    headers: { Origin: "https://evil.example" },
    data: { shopId, section: "memo", data: { ownerMemo: "x" } },
  });
  expect(crossSite.status()).toBe(403);

  // 로그인하지 않으면 401
  const anonymous = await request.patch("/api/shop/section", { data: { shopId, section: "memo", data: { ownerMemo: "x" } } });
  expect(anonymous.status()).toBe(401);
});

test("owner2 는 owner 의 가게를 고칠 수 없다", async ({ page }) => {
  await login(page, "owner2@example.com");
  const headers = sameOrigin(page);
  const section = await page.request.patch("/api/shop/section", {
    headers,
    data: { shopId: "example-shop", section: "memo", data: { ownerMemo: "남의 가게" } },
  });
  expect(section.status()).toBe(403);
  const slug = await page.request.put("/api/shop/slug", { headers, data: { shopId: "example-shop", slug: "stolen-by-owner2" } });
  expect(slug.status()).toBe(403);
  const photo = await page.request.delete("/api/shop/photos", { headers, data: { shopId: "example-shop", photoId: "p1" } });
  expect(photo.status()).toBe(403);
  const upload = await page.request.post("/api/shop/photos?shopId=example-shop", {
    headers,
    multipart: { kind: "interior", file: { name: "a.png", mimeType: "image/png", buffer: solidPng(400, 300) } },
  });
  expect(upload.status()).toBe(403);
  const check = await page.request.get("/api/shop/slug?slug=example-skin&shopId=example-shop");
  expect(check.status()).toBe(403);

  // owner2 의 화면에는 owner 의 메모가 보이지 않는다
  await page.goto("/dashboard/shop?section=memo");
  await expect(page.getByText("(예시) 원장님 내부 메모")).toHaveCount(0);
});

test("매니저는 라이트 가게를 고칠 수 없고, 화면에 매니저 메모가 나가지 않는다", async ({ page }) => {
  await login(page, "manager@example.com");
  const res = await page.request.patch("/api/shop/section", {
    headers: sameOrigin(page),
    data: { shopId: "example-shop", section: "memo", data: { ownerMemo: "매니저" } },
  });
  expect(res.status()).toBe(403);
  expect((await res.json()).code).toBe("plan_not_allowed");

  // 프리미엄 가게는 "대신 수정하기"로 같은 입력 화면을 연다 (읽기만 확인)
  const acting = await page.request.post("/api/auth/acting-shop", { headers: sameOrigin(page), data: { shopId: "premium-shop" } });
  expect(acting.ok()).toBe(true);
  await page.goto("/dashboard/shop");
  await expect(page.getByText("매니저 모드로 원장님 가게를 고치고 있어요")).toBeVisible();
  await expect(page.getByLabel(/가게 이름/)).toHaveValue("예시 프리미엄 에스테틱");
  const html = await page.content();
  expect(html).not.toContain("managerMemo");
  expect(html).not.toContain("seed-owner3");
});
