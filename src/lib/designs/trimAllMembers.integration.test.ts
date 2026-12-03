import { describe, expect, it } from "vitest";

/**
 * 보관 기간이 지난 디자인 지우기 통합 테스트 (Firebase 에뮬레이터). 실행:
 *   npx firebase emulators:exec --project demo-shop-promo --only auth,firestore,storage \
 *     "npx vitest run src/lib/designs/trimAllMembers.integration.test.ts"
 * 에뮬레이터가 아니거나 demo- 프로젝트가 아니면 건너뛴다 (실제 회원 자료를 지우지 않게).
 */
const host = process.env.FIRESTORE_EMULATOR_HOST ?? "";
const project = process.env.FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT ?? "";
const enabled = /^(127\.0\.0\.1|localhost):\d+$/.test(host) && project.startsWith("demo-");

describe.skipIf(!enabled)("다시 오지 않는 손님의 지난 디자인 (에뮬레이터)", async () => {
  const { bucket, db } = await import("@/lib/firebase/admin");
  const { trimAllMembers } = await import("./designs");

  async function design(uid: string, days: number) {
    const ref = db.collection("designs").doc();
    const file = bucket.file(`designs/${uid}/${ref.id}/a.jpg`);
    await ref.set({ uid, createdAt: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString() });
    await file.save(Buffer.from("x"), { resumable: false });
    return async () => [(await ref.get()).exists, (await file.exists())[0]];
  }
  async function member(name: string, role: "owner" | "manager", plan: string) {
    const uid = `${name}${Date.now()}`;
    await db.doc(`users/${uid}`).set({ role, name, email: `${uid}@example.com`, phone: "", createdAt: new Date().toISOString() });
    await db.doc(`credits/${uid}`).set({ plan, balance: 0, unit: 100 });
    return uid;
  }

  it("무료 체험의 8일 된 디자인만 사진까지 지우고, 6일 된 것 · 유료 회원 · 관리자 것은 둔다", async () => {
    const free = await member("free", "owner", "free");
    const old = await design(free, 8);
    const recent = await design(free, 6);
    const paid = await design(await member("paid", "owner", "pro"), 30);
    const manager = await design(await member("manager", "manager", "free"), 30);

    await trimAllMembers();

    expect(await old()).toEqual([false, false]);
    for (const kept of [recent, paid, manager]) expect(await kept()).toEqual([true, true]);
  });
});
