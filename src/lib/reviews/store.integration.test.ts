import { describe, expect, it } from "vitest";
import type { ReviewMeta } from "./review";

/** 검토 링크 저장 · 지우기 (Firebase 에뮬레이터). 실행 방법은 security/retention.integration.test.ts 와 같다 */
const host = process.env.FIRESTORE_EMULATOR_HOST ?? "";
const project = process.env.FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT ?? "";
const enabled = /^(127\.0\.0\.1|localhost):\d+$/.test(host) && project.startsWith("demo-");

describe.skipIf(!enabled)("검토 링크 (에뮬레이터)", async () => {
  const { db } = await import("@/lib/firebase/admin");
  const { addReview, answerReview, deleteOldReviews, getReview, reviewVideo } = await import("./store");
  const meta = (work: string, n: number): ReviewMeta => ({ work, n, shop: "가게", title: "릴스", seconds: 3, facts: [], changed: [], poster: "", cuts: [{ id: "a", name: "장면", start: 0, thumb: "" }] });

  it("같은 차수를 다시 올리면 같은 링크, 새 차수가 나오면 지난 링크로 확정할 수 없다", async () => {
    const work = crypto.randomUUID();
    const one = await addReview(meta(work, 1), Buffer.from("v"));
    expect(await addReview(meta(work, 1), Buffer.from("v"))).toBe(one);
    const two = await addReview(meta(work, 2), Buffer.from("v"));
    await expect(answerReview(one, { do: "ok" })).rejects.toMatchObject({ status: 409 });
    expect((await getReview(one))?.latest).toMatchObject({ token: two, n: 2 });
    expect((await answerReview(two, { do: "ok" })).okAt).toBeTruthy();
  });

  it("기한이 지나면 링크와 영상을 같이 지운다", async () => {
    const [old, now] = [crypto.randomUUID(), crypto.randomUUID()];
    const [a, b] = [await addReview(meta(old, 1), Buffer.from("v")), await addReview(meta(now, 1), Buffer.from("v"))];
    await db.doc(`reviewWorks/${old}`).update({ at: Date.now() - 91 * 24 * 60 * 60 * 1000 });
    await deleteOldReviews();
    expect([await getReview(a), await reviewVideo(a)]).toEqual([null, null]);
    expect(await getReview(b)).not.toBeNull();
  });
});
