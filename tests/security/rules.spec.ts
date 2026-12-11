import { expect, test } from "@playwright/test";
import { FIRESTORE_EMULATOR, PROJECT_ID, STORAGE_EMULATOR, emulatorSignIn } from "./helpers";

/**
 * 보안 규칙 (firestore.rules, storage.rules) — 에뮬레이터 REST API 로 "브라우저처럼" 불러 본다.
 * (@firebase/rules-unit-testing 이 설치되어 있지 않아서 REST 로 확인)
 * "Bearer owner" 는 에뮬레이터 관리자 권한(규칙 무시)이라 준비할 때만 쓴다.
 */

const DOCS = `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const BUCKET = `${PROJECT_ID}.appspot.com`;
const STORAGE = `${STORAGE_EMULATOR}/v0/b/${BUCKET}/o`;

test("Firestore: 로그인 여부와 상관없이 브라우저는 아무 문서도 읽고 쓸 수 없다", async ({
  request,
}) => {
  const owner = await emulatorSignIn(request, "owner@example.com");
  expect(owner).not.toBeNull();
  const asOwner = { Authorization: `Bearer ${owner!.idToken}` };

  const variants: Array<Record<string, string>> = [{}, asOwner];
  for (const headers of variants) {
    for (const docPath of [
      "shops/example-shop",
      "users/seed-owner",
      "subscriptions/example-shop",
      "shops/example-shop/content/landing",
    ]) {
      const res = await request.get(`${DOCS}/${docPath}`, { headers });
      expect(res.status(), `GET ${docPath}`).toBe(403);
    }
    for (const col of ["shops", "users", "payments", "aiUsage", "rateLimits", "userConsents"]) {
      const res = await request.get(`${DOCS}/${col}`, { headers });
      expect(res.status(), `LIST ${col}`).toBe(403);
    }
    const write = await request.patch(`${DOCS}/shops/example-shop?updateMask.fieldPaths=plan`, {
      headers,
      data: { fields: { plan: { stringValue: "premium" } } },
    });
    expect(write.status()).toBe(403);
    const create = await request.post(`${DOCS}/users?documentId=mods-rules-${Date.now()}`, {
      headers,
      data: { fields: { role: { stringValue: "manager" } } },
    });
    expect(create.status()).toBe(403);
  }
});

test("Storage: 가게 사진은 하나씩 읽기만, 목록·쓰기·다른 경로는 막힘", async ({ request }) => {
  const photoPath = `shops/example-shop/photos/mods-rules-test.txt`;
  // 준비: 관리자 권한으로 파일 하나 올리기
  const setup = await request.post(`${STORAGE}?name=${encodeURIComponent(photoPath)}`, {
    headers: { Authorization: "Bearer owner", "Content-Type": "text/plain" },
    data: "rules test",
  });
  expect(setup.ok(), await setup.text()).toBe(true);

  // 누구나 파일 하나는 읽을 수 있다 (손님 페이지 사진)
  const get = await request.get(`${STORAGE}/${encodeURIComponent(photoPath)}?alt=media`);
  expect(get.status()).toBe(200);

  const owner = await emulatorSignIn(request, "owner@example.com");
  const variants: Array<Record<string, string>> = [
    {},
    { Authorization: `Bearer ${owner!.idToken}` },
  ];
  for (const headers of variants) {
    const upload = await request.post(
      `${STORAGE}?name=${encodeURIComponent("shops/example-shop/photos/mods-evil.txt")}`,
      {
        headers: { ...headers, "Content-Type": "text/plain" },
        data: "evil",
      },
    );
    expect(upload.status(), "올리기").toBe(403);
    const del = await request.delete(`${STORAGE}/${encodeURIComponent(photoPath)}`, { headers });
    expect(del.status(), "지우기").toBe(403);
    const list = await request.get(
      `${STORAGE}?prefix=${encodeURIComponent("shops/example-shop/photos/")}`,
      { headers },
    );
    expect(list.status(), "목록").toBe(403);
    const privateRead = await request.get(
      `${STORAGE}/${encodeURIComponent("private/mods.txt")}?alt=media`,
      { headers },
    );
    expect([403, 404]).toContain(privateRead.status());
  }

  // 정리
  await request.delete(`${STORAGE}/${encodeURIComponent(photoPath)}`, {
    headers: { Authorization: "Bearer owner" },
  });
});
