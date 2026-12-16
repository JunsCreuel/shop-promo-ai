import "server-only";
import { db } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import { codeId, newCode, pairs, seal, unseal, type Sealed } from "./studioSeal";

/** 관리자의 지금 로그인을 PROMO 스튜디오에 넘긴다. 코드는 2분 안에 한 번만 (studioCodes/{코드 해시}) */
const COL = "studioCodes";
const LIVE_MS = 2 * 60 * 1000;
type Row = { uid: string; challenge: string; sealed: Sealed; until: number };

export async function issueStudioCode(uid: string, session: string, challenge: string): Promise<string> {
  // 쓰지 않고 남은 예전 코드는 지운다
  const old = await db.collection(COL).where("uid", "==", uid).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));
  const code = newCode();
  const row: Row = { uid, challenge, sealed: seal(code, session), until: Date.now() + LIVE_MS };
  await db.collection(COL).doc(codeId(code)).set(row);
  return code;
}

export async function takeStudioSession(code: string, verifier: string): Promise<string> {
  const ref = db.collection(COL).doc(codeId(code));
  const row = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) tx.delete(ref);
    return snap.exists ? (snap.data() as Row) : null;
  });
  if (!row || row.until < Date.now() || !pairs(verifier, row.challenge)) throw new HttpError(401, "unauthorized", "연결 시간이 지났어요. 프로그램에서 다시 로그인해 주세요.");
  return unseal(code, row.sealed);
}
