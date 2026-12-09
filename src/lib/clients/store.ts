import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/firebase/admin";
import { type Client, type ClientInput, CLIENT_ID } from "./clients";
import { APP_MSG_MAX, INVITE_CODE, type AppMessage, type AppWho } from "./app";
import type { Plan, PlanItem, PlanStatus } from "./plan";

const COL = "clients";

const toClient = (id: string, d: FirebaseFirestore.DocumentData): Client => ({
  id,
  name: String(d.name ?? ""),
  industry: String(d.industry ?? ""),
  area: String(d.area ?? ""),
  phone: String(d.phone ?? ""),
  address: String(d.address ?? ""),
  menu: String(d.menu ?? ""),
  colors: String(d.colors ?? ""),
  tone: String(d.tone ?? ""),
  note: String(d.note ?? ""),
  ownerUid: String(d.ownerUid ?? ""),
  invite: String(d.invite ?? ""),
  createdAt: String(d.createdAt ?? ""),
  updatedAt: String(d.updatedAt ?? ""),
});

export async function listClients(): Promise<Client[]> {
  const snap = await db.collection(COL).orderBy("updatedAt", "desc").limit(300).get();
  return snap.docs.map((d) => toClient(d.id, d.data()));
}

export async function getClient(id: string): Promise<Client | null> {
  if (!CLIENT_ID.test(id)) return null;
  const snap = await db.collection(COL).doc(id).get();
  return snap.exists ? toClient(snap.id, snap.data()!) : null;
}

export async function addClient(v: ClientInput): Promise<string> {
  const now = new Date().toISOString();
  const ref = await db.collection(COL).add({ ...v, createdAt: now, updatedAt: now });
  return ref.id;
}

export async function updateClient(id: string, v: ClientInput): Promise<boolean> {
  if (!(await getClient(id))) return false;
  await db.collection(COL).doc(id).set({ ...v, updatedAt: new Date().toISOString() }, { merge: true });
  return true;
}

export async function deleteClient(id: string): Promise<void> {
  if (CLIENT_ID.test(id)) await db.collection(COL).doc(id).delete();
}

export type ClientDesign = { id: string; title: string; thumb: string; createdAt: string };

/** 이 가게로 만든 홍보물 (최근 순) */
export async function clientDesigns(id: string): Promise<ClientDesign[]> {
  if (!CLIENT_ID.test(id)) return [];
  const snap = await db.collection("designs").where("clientId", "==", id).select("title", "thumb", "createdAt").limit(60).get();
  return snap.docs
    .map((d) => ({ id: d.id, title: String(d.get("title") ?? ""), thumb: String(d.get("thumb") ?? ""), createdAt: String(d.get("createdAt") ?? "") }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** 사장님 앱 초대 코드를 새로 만든다 (예전 코드는 못 씀) */
export async function makeInvite(id: string): Promise<string | null> {
  if (!(await getClient(id))) return null;
  const code = randomBytes(12).toString("base64url");
  await db.collection(COL).doc(id).set({ invite: code, updatedAt: new Date().toISOString() }, { merge: true });
  return code;
}

/** 초대 코드로 사장님 계정을 가게에 잇는다. 코드는 한 번만 — 쓰면 지움. 이미 다른 가게에 이어진 계정이면 그 연결은 풀림 */
export async function claimInvite(code: string, uid: string): Promise<Client | null> {
  if (!INVITE_CODE.test(code)) return null;
  const hit = await db.collection(COL).where("invite", "==", code).limit(1).get();
  const doc = hit.docs[0];
  if (!doc) return null;
  const before = await db.collection(COL).where("ownerUid", "==", uid).get();
  const batch = db.batch();
  for (const d of before.docs) if (d.id !== doc.id) batch.set(d.ref, { ownerUid: "" }, { merge: true });
  batch.set(doc.ref, { ownerUid: uid, invite: "", updatedAt: new Date().toISOString() }, { merge: true });
  await batch.commit();
  return getClient(doc.id);
}

/** 이 계정이 사장님인 가게 */
export async function clientOfOwner(uid: string): Promise<Client | null> {
  const snap = await db.collection(COL).where("ownerUid", "==", uid).limit(1).get();
  const d = snap.docs[0];
  return d ? toClient(d.id, d.data()) : null;
}

const msgs = (id: string) => db.collection(COL).doc(id).collection("messages");

/** 최근 대화 (오래된 것부터) */
export async function listMessages(id: string, limit = 60): Promise<AppMessage[]> {
  if (!CLIENT_ID.test(id)) return [];
  const snap = await msgs(id).orderBy("at", "desc").limit(limit).get();
  return snap.docs
    .map((d) => ({ id: d.id, who: d.get("who") as AppWho, text: String(d.get("text") ?? ""), at: String(d.get("at") ?? ""), ask: Boolean(d.get("ask")) }))
    .reverse();
}

export async function addMessage(id: string, who: AppWho, text: string, ask = false): Promise<AppMessage> {
  const at = new Date().toISOString();
  const clean = text.trim().slice(0, APP_MSG_MAX);
  const ref = await msgs(id).add({ who, text: clean, at, ask });
  await db.collection(COL).doc(id).set({ lastAt: at, ...(who === "owner" ? { unread: true } : { unread: false }) }, { merge: true });
  return { id: ref.id, who, text: clean, at, ask };
}

const plans = (id: string) => db.collection(COL).doc(id).collection("plans");

/** 이번 달 홍보 달력 (없으면 null) */
export async function getPlan(id: string, month: string): Promise<Plan | null> {
  if (!CLIENT_ID.test(id)) return null;
  const snap = await plans(id).doc(month).get();
  if (!snap.exists) return null;
  return { month, items: (snap.get("items") ?? []) as PlanItem[], at: String(snap.get("at") ?? "") };
}

export async function savePlan(id: string, month: string, items: PlanItem[]): Promise<Plan> {
  const at = new Date().toISOString();
  await plans(id).doc(month).set({ items, at });
  return { month, items, at };
}

/** 제안 하나의 상태 바꾸기. 바뀐 줄을 돌려줌 (없으면 null) */
export async function setPlanStatus(id: string, month: string, itemId: string, status: PlanStatus): Promise<PlanItem | null> {
  return db.runTransaction(async (tx) => {
    const ref = plans(id).doc(month);
    const snap = await tx.get(ref);
    const items = (snap.get("items") ?? []) as PlanItem[];
    const hit = items.find((x) => x.id === itemId);
    if (!hit) return null;
    const next = items.map((x) => (x.id === itemId ? { ...x, status } : x));
    tx.set(ref, { items: next }, { merge: true });
    return { ...hit, status };
  });
}
