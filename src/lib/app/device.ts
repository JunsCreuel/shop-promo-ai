import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import { getSessionUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/types";
import type { Client, ClientInput } from "@/lib/clients/clients";
import { appOpen, INVITE_CODE } from "@/lib/clients/app";
import { getClient } from "@/lib/clients/store";
import { appClient } from "./whose";

/**
 * 스토어 앱(사장님 휴대폰 앱) 로그인. 담당자가 준 연결 코드를 앱에 넣으면 기기 열쇠(긴 무작위 글)를 준다.
 * 앱은 요청마다 Authorization: Bearer <열쇠>. 서버에는 열쇠의 해시만 둔다 (appDevices/{sha256}) — 연결 끊기 = 그 문서를 지움.
 * 웹 /app 은 관리자 미리 보기만 (로그인 쿠키).
 */
const COL = "appDevices";
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** 앱 사장님을 서버 기록(횟수 · 원가)에서 부를 이름 */
const ownerOf = (c: Client, at: string): SessionUser => ({
  uid: `app_${c.id}`,
  role: "owner",
  name: c.name,
  email: "",
  phone: "",
  createdAt: at,
});

function bearer(request: Request): string | null {
  const m = (request.headers.get("authorization") ?? "").match(/^Bearer\s+(\S+)$/i);
  return m && TOKEN.test(m[1]) ? m[1] : null;
}

/** 연결 코드 → 가게에 기기를 잇고 열쇠를 준다. 코드는 한 번만 (쓰면 지움, 심사용 가게 코드는 남김) */
export async function linkDevice(
  code: string,
  label: string,
): Promise<{ token: string; client: Client }> {
  if (!INVITE_CODE.test(code))
    throw new HttpError(404, "not_found", "연결 코드를 다시 확인해 주세요.");
  const hit = await db.collection("clients").where("invite", "==", code).limit(1).get();
  const doc = hit.docs[0];
  if (!doc) throw new HttpError(404, "not_found", "연결 코드를 다시 확인해 주세요.");
  const token = randomBytes(32).toString("base64url");
  const at = new Date().toISOString();
  const batch = db.batch();
  batch.set(
    doc.ref,
    { ...(doc.get("inviteReuse") === true ? {} : { invite: "" }), appLinkedAt: at, updatedAt: at },
    { merge: true },
  );
  batch.set(db.collection(COL).doc(hash(token)), {
    clientId: doc.id,
    label: label.slice(0, 60),
    at,
    lastAt: at,
  });
  await batch.commit();
  const client = await getClient(doc.id);
  if (!client) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
  return { token, client };
}

/** 사장님이 앱에서 직접 가게를 등록하고 이 기기를 잇는다 (담당자 연결 코드 없이). source = "app" */
export async function registerShop(
  v: ClientInput,
  label: string,
): Promise<{ token: string; client: Client }> {
  const token = randomBytes(32).toString("base64url");
  const at = new Date().toISOString();
  const ref = db.collection("clients").doc();
  const batch = db.batch();
  batch.set(ref, {
    ...v,
    source: "app",
    invite: "",
    appLinkedAt: at,
    createdAt: at,
    updatedAt: at,
  });
  batch.set(db.collection(COL).doc(hash(token)), {
    clientId: ref.id,
    label: label.slice(0, 60),
    at,
    lastAt: at,
  });
  await batch.commit();
  const client = await getClient(ref.id);
  if (!client) throw new HttpError(500, "internal_error", "가게를 만들지 못했어요.");
  return { token, client };
}

/** 알림 주소(Expo 푸시 토큰)를 이 기기에 적는다. 기기 열쇠가 없거나 끊긴 기기면 false */
export async function setPushToken(request: Request, push: string): Promise<boolean> {
  const t = bearer(request);
  if (!t) return false;
  const ref = db.collection(COL).doc(hash(t));
  if (!(await ref.get()).exists) return false;
  await ref.update({ push, pushAt: new Date().toISOString() });
  return true;
}

/** 이 가게에 이어진 기기들의 알림 주소 (문서 id 와 함께, 지울 때 씀) */
export async function pushTargets(clientId: string): Promise<Array<{ id: string; push: string }>> {
  const snap = await db.collection(COL).where("clientId", "==", clientId).get();
  return snap.docs
    .filter((d) => typeof d.get("push") === "string")
    .map((d) => ({ id: d.id, push: String(d.get("push")) }));
}

/** 더는 받지 않는 알림 주소를 지운다 (앱을 지운 휴대폰) */
export async function dropPush(ids: string[]): Promise<void> {
  await Promise.all(
    ids.map((id) =>
      db
        .collection(COL)
        .doc(id)
        .update({ push: null })
        .catch(() => null),
    ),
  );
}

export async function unlinkDevice(request: Request): Promise<void> {
  const t = bearer(request);
  if (t) await db.collection(COL).doc(hash(t)).delete();
}

/** 이 가게에 이어진 기기 수 (관리자 화면) */
export async function deviceCount(clientId: string): Promise<number> {
  const snap = await db.collection(COL).where("clientId", "==", clientId).count().get();
  return snap.data().count;
}

/** 사장님 앱 요청을 보낸 사람과 가게: 기기 열쇠(스토어 앱) → 없으면 로그인 쿠키(웹 /app 관리자 미리 보기). 없으면 401 · 403 · 404 */
export async function appCaller(request: Request): Promise<{ user: SessionUser; client: Client }> {
  const t = bearer(request);
  if (t) {
    const ref = db.collection(COL).doc(hash(t));
    const snap = await ref.get();
    const client = snap.exists ? await getClient(String(snap.get("clientId"))) : null;
    if (!client)
      throw new HttpError(401, "unauthorized", "연결이 끊겼어요. 연결 코드를 다시 넣어 주세요.");
    const at = String(snap.get("at") ?? new Date().toISOString());
    // 마지막 사용 때 (하루 한 번 정도만 적어도 충분)
    if (Date.now() - Date.parse(String(snap.get("lastAt") ?? 0)) > 6 * 3600_000)
      ref.update({ lastAt: new Date().toISOString() }).catch(() => null);
    const user = ownerOf(client, at);
    if (!appOpen(new Date(), user.role))
      throw new HttpError(403, "forbidden", "아직 열지 않았어요.");
    return { user, client };
  }
  // 웹(로그인 쿠키)은 관리자 미리 보기만 — 사장님은 스토어 앱(기기 열쇠)으로 (lib/site/areas.ts)
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
  if (user.role !== "manager")
    throw new HttpError(403, "forbidden", "PROMO 매니저 앱에서 이용해 주세요.");
  const client = await appClient(user);
  if (!client) throw new HttpError(404, "not_found", "연결된 가게가 없어요.");
  return { user, client };
}
