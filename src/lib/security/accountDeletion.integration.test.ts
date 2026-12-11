import { describe, expect, it } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * 회원 탈퇴 통합 테스트 (Firebase 에뮬레이터). 실행:
 *   npx firebase emulators:exec --project demo-shop-promo --only auth,firestore,storage \
 *     "npx vitest run src/lib/security/accountDeletion.integration.test.ts"
 * 에뮬레이터가 아니거나 demo- 프로젝트가 아니면 건너뛴다 (실제 회원 자료를 지우지 않게).
 */
const host = process.env.FIRESTORE_EMULATOR_HOST ?? "";
const project = process.env.FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT ?? "";
const enabled = /^(127\.0\.0\.1|localhost):\d+$/.test(host) && project.startsWith("demo-");

describe.skipIf(!enabled)("회원 탈퇴 (에뮬레이터)", async () => {
  const { auth, bucket, db } = await import("@/lib/firebase/admin");
  const { deleteOwnerAccount } = await import("./accountDeletion");

  /** 구글로 가입한 손님 한 명의 자료 (개인정보처리방침 4조 "탈퇴할 때까지") */
  async function member(uid: string) {
    const docs = {
      user: db.doc(`users/${uid}`),
      consents: db.doc(`userConsents/${uid}`),
      credits: db.doc(`credits/${uid}`),
      onboarding: db.doc(`onboarding/${uid}`),
      profile: db.doc(`shopProfiles/${uid}`),
      taste: db.doc(`shopTastes/${uid}`),
      design: db.doc(`designs/design-${uid}`),
      ticket: db.doc(`creditTickets/ticket-${uid}`),
      once: db.doc(`requestOnce/${uid}_11111111-2222-3333-4444-555555555555`),
      store: db.doc(`stores/store-${uid}`),
      event: db.doc(`stores/store-${uid}/events/event-1`),
    };
    const files = [
      `designs/${uid}/design-${uid}/a.jpg`,
      `tickets/${uid}/ticket-${uid}/photo-0.jpg`,
    ].map((p) => bucket.file(p));
    await auth.createUser({ uid, email: `${uid}@example.com` });
    await Promise.all([
      docs.user.set({ role: "owner" }),
      docs.consents.set({ terms: {} }),
      docs.credits.set({ balance: 1 }),
      docs.onboarding.set({ shopName: "가게" }),
      docs.profile.set({ phone: "010" }),
      docs.taste.set({ picks: ["bg-light"], look: null }),
      docs.design.set({ uid, title: "포스터" }),
      docs.ticket.set({ uid }),
      docs.once.set({ state: "done", json: "{}" }),
      docs.store.set({ ownerUid: uid, memberUids: [uid] }),
      docs.event.set({ kind: "sale" }),
      ...files.map((f) => f.save(Buffer.from("x"), { resumable: false })),
    ]);
    return async () => {
      const left: string[] = [];
      for (const [name, ref] of Object.entries(docs)) if ((await ref.get()).exists) left.push(name);
      for (const f of files) if ((await f.exists())[0]) left.push(f.name.split("/")[0]);
      if (await auth.getUser(uid).catch(() => null)) left.push("login");
      return left;
    };
  }

  const ALL = [
    "user",
    "consents",
    "credits",
    "onboarding",
    "profile",
    "taste",
    "design",
    "ticket",
    "once",
    "store",
    "event",
    "designs",
    "tickets",
    "login",
  ];
  const asUser = (uid: string) => ({ uid, role: "owner" }) as SessionUser;

  it("탈퇴한 사람의 자료는 모두 지우고, 이름이 비슷한 다른 사람 것은 그대로 둔다", async () => {
    const gone = `gone${Date.now()}`;
    const leftOfGone = await member(gone);
    const leftOfOther = await member(`${gone}0`);
    expect(await leftOfGone()).toEqual(ALL);

    await deleteOwnerAccount(asUser(gone));

    expect(await leftOfGone()).toEqual([]);
    expect(await leftOfOther()).toEqual(ALL);
  });
});
