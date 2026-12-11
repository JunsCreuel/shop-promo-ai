import "server-only";
import { db } from "@/lib/firebase/admin";
import { isStale, type OnceDoc, type OnceStore } from "./once";

/**
 * 같은 요청 한 번만 — Firestore 저장 (requestOnce/{uid}_{key}). 결과는 JSON 글로 저장한다
 * (분석 결과에 배열 속 배열·undefined 가 있을 수 있어 그대로는 Firestore 에 못 넣음). 화면에서는 읽고 쓸 수 없다 (firestore.rules 전체 닫힘).
 */
const COL = "requestOnce";
type Stored = { state: "pending" | "done"; at: number; json?: string };

const toDoc = (s: Stored): OnceDoc => ({
  state: s.state,
  at: s.at,
  ...(s.json ? { response: JSON.parse(s.json) as unknown } : {}),
});

export const firestoreOnceStore: OnceStore = {
  async claim(id, now) {
    const ref = db.collection(COL).doc(id);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const cur = snap.exists ? toDoc(snap.data() as Stored) : null;
      if (cur && !isStale(cur, now)) return cur;
      tx.set(ref, { state: "pending", at: now } satisfies Stored);
      return null;
    });
  },
  async get(id) {
    const snap = await db.collection(COL).doc(id).get();
    return snap.exists ? toDoc(snap.data() as Stored) : null;
  },
  async finish(id, response, now) {
    await db
      .collection(COL)
      .doc(id)
      .set({ state: "done", at: now, json: JSON.stringify(response) } satisfies Stored);
  },
  async release(id) {
    await db.collection(COL).doc(id).delete();
  },
};
