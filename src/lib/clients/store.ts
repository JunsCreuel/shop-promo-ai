import "server-only";
import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { bucket, db } from "@/lib/firebase/admin";
import { type Client, type ClientInput, CLIENT_ID, waitsForStaff } from "./clients";
import { APP_MSG_MAX, type AgentCard, type AppMessage, type AppWho } from "./app";
import { monthKey, type Plan, type PlanItem, type PlanStatus } from "./plan";
import { cleanWork, MANUAL_MAX_MINUTES, MANUAL_WHAT_MAX, type WorkKind, type WorkMonth } from "./workLog";
import { deleteBriefsOf } from "./briefStore";
import { PROOF_ID, applyMenu, ownerSees, type AppProof, type ChangeState, type ProofStatus, type ShopChange } from "./proofs";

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
  inviteReuse: d.inviteReuse === true,
  source: d.source === "app" || d.source === "web" ? d.source : "",
  paid: d.paid === true,
  ...(d.ownerAt ? { ownerAt: String(d.ownerAt) } : {}),
  ...(d.seenAt ? { seenAt: String(d.seenAt) } : {}),
  createdAt: String(d.createdAt ?? ""),
  updatedAt: String(d.updatedAt ?? ""),
});

export async function listClients(): Promise<Client[]> {
  const snap = await db.collection(COL).orderBy("updatedAt", "desc").limit(300).get();
  return snap.docs.map((d) => toClient(d.id, d.data()));
}

/** 담당자가 가게 화면을 열었음 (메뉴 숫자 · 가게 목록 "새 말"에서 빠짐) */
export async function markSeen(id: string): Promise<void> {
  if (!CLIENT_ID.test(id)) return;
  await db.collection(COL).doc(id).set({ seenAt: new Date().toISOString() }, { merge: true });
}

/** 관리자 메뉴 숫자: 담당자가 아직 보지 않은 사장님 말이 있는 가게 수 */
export async function clientsWaiting(): Promise<number> {
  const snap = await db.collection(COL).select("ownerAt", "seenAt").limit(300).get();
  return snap.docs.filter((d) => waitsForStaff({ ownerAt: d.get("ownerAt") ?? "", seenAt: d.get("seenAt") ?? "" })).length;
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

/** 관리 서비스 이용 중 켜기 · 끄기 */
export async function setPaid(id: string, paid: boolean): Promise<boolean> {
  if (!(await getClient(id))) return false;
  await db.collection(COL).doc(id).set({ paid, updatedAt: new Date().toISOString() }, { merge: true });
  return true;
}

/** 가게를 지운다: 가게 문서와 그 아래 대화 · 홍보 달력 · 보낸 시안 · 일한 시간 기록, 이어진 휴대폰 연결 · 홍보물 주문서까지 (만든 홍보물 designs 는 남음) */
export async function deleteClient(id: string): Promise<void> {
  if (!CLIENT_ID.test(id)) return;
  await db.recursiveDelete(db.collection(COL).doc(id));
  await db.collection("shopTastes").doc(`client_${id}`).delete();
  // 시안 · 로고 · 가게 사진 그림 (저장소)
  await bucket.deleteFiles({ prefix: `clients/${id}/` }).catch((e: unknown) => console.warn("[clients] 그림 지우기", e instanceof Error ? e.message.slice(0, 120) : ""));
  const devices = await db.collection("appDevices").where("clientId", "==", id).get();
  if (!devices.empty) {
    const batch = db.batch();
    devices.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  await deleteBriefsOf(id);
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

/** 사장님 앱 초대 코드를 새로 만든다 (예전 코드는 못 씀). reuse = 써도 지우지 않는 코드 (스토어 심사용 가게) */
export async function makeInvite(id: string, reuse = false): Promise<string | null> {
  if (!(await getClient(id))) return null;
  const code = randomBytes(12).toString("base64url");
  await db.collection(COL).doc(id).set({ invite: code, inviteReuse: reuse, updatedAt: new Date().toISOString() }, { merge: true });
  return code;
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
  return snap.docs.map((d) => toMessage(d.id, d.data())).reverse();
}

/** 관리자 시험 시안 그림 열쇠 (lib/agent/draftJob.ts DRAFT_KEY 와 같은 모양. 서버 전용 파일을 끌어오지 않으려고 따로 둠) */
const DRAFT_KEY_RE = /^[A-Za-z0-9_-]{6,40}$/;

function toMessage(id: string, d: FirebaseFirestore.DocumentData): AppMessage {
  return {
    id,
    who: d.who as AppWho,
    text: String(d.text ?? ""),
    at: String(d.at ?? ""),
    ask: Boolean(d.ask),
    ...(Array.isArray(d.work) && d.work.length ? { work: d.work.map(String) } : {}),
    ...(typeof d.proof === "string" && d.proof ? { proof: d.proof } : {}),
    ...(d.change ? { change: d.change as ShopChange, changeState: (d.changeState ?? "pending") as ChangeState } : {}),
    ...(d.offer === "brief" ? { offer: "brief" as const } : {}),
    ...(typeof d.plan === "string" && d.plan ? { plan: d.plan } : {}),
    ...(typeof d.photo === "string" && d.photo ? { photo: d.photo } : {}),
    ...(typeof d.draft === "string" && DRAFT_KEY_RE.test(d.draft) ? { draft: d.draft } : {}),
    ...(Array.isArray(d.actions) && d.actions.length ? { actions: (d.actions as AgentCard[]).map((a) => ({ id: String(a.id), title: String(a.title), state: a.state })) } : {}),
  };
}

type MessageExtra = Partial<Pick<AppMessage, "work" | "proof" | "change" | "offer" | "plan" | "photo" | "draft">> & { actions?: Pick<AgentCard, "id" | "title">[] };

export async function addMessage(id: string, who: AppWho, text: string, ask = false, extra: MessageExtra = {}): Promise<AppMessage> {
  const at = new Date().toISOString();
  const clean = text.trim().slice(0, APP_MSG_MAX);
  const row = {
    who,
    text: clean,
    at,
    ask,
    ...(extra.work?.length ? { work: extra.work.slice(0, 6) } : {}),
    ...(extra.proof ? { proof: extra.proof } : {}),
    ...(extra.change ? { change: extra.change, changeState: "pending" } : {}),
    ...(extra.offer ? { offer: extra.offer } : {}),
    ...(extra.plan ? { plan: extra.plan } : {}),
    ...(extra.photo ? { photo: extra.photo } : {}),
    ...(extra.draft && DRAFT_KEY_RE.test(extra.draft) ? { draft: extra.draft } : {}),
    ...(extra.actions?.length ? { actions: extra.actions.slice(0, 4).map((a) => ({ id: a.id, title: a.title.slice(0, 200), state: "pending" as const })) } : {}),
  };
  const ref = await msgs(id).add(row);
  await db.collection(COL).doc(id).set({ lastAt: at, ...(who === "owner" ? { unread: true, ownerAt: at } : { unread: false }), ...(who === "staff" ? { seenAt: at } : {}) }, { merge: true });
  return toMessage(ref.id, row);
}

/** 대화의 가게 정보 바꾸기 카드에 답한다 (ok = 바꾸기). 이미 답한 카드면 null */
export async function answerChange(id: string, messageId: string, ok: boolean): Promise<AppMessage | null> {
  if (!PROOF_ID.test(messageId)) return null;
  const ref = msgs(id).doc(messageId);
  const done = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const change = snap.get("change") as ShopChange | undefined;
    if (!change || (snap.get("changeState") ?? "pending") !== "pending") return null;
    const cref = db.collection(COL).doc(id);
    const c = await tx.get(cref);
    if (!c.exists) return null;
    if (ok)
      tx.set(
        cref,
        {
          ...(change.menu?.length ? { menu: applyMenu(String(c.get("menu") ?? ""), change.menu) } : {}),
          ...(change.phone ? { phone: change.phone } : {}),
          ...(change.address ? { address: change.address } : {}),
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
    tx.update(ref, { changeState: ok ? "done" : "no" });
    return toMessage(snap.id, { ...snap.data(), changeState: ok ? "done" : "no" });
  });
  return done;
}

/** 대화의 확인 카드(새 두뇌) 하나에 답을 적는다. 이미 답한 카드 · 없는 카드면 null */
export async function markAgentCard(id: string, messageId: string, actionId: string, state: "done" | "no"): Promise<AppMessage | null> {
  if (!PROOF_ID.test(messageId)) return null;
  const ref = msgs(id).doc(messageId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const cards = snap.get("actions") as AgentCard[] | undefined;
    const card = cards?.find((a) => a.id === actionId);
    if (!cards || !card || card.state !== "pending") return null;
    const next = cards.map((a) => (a.id === actionId ? { ...a, state } : a));
    tx.update(ref, { actions: next });
    return toMessage(snap.id, { ...snap.data(), actions: next });
  });
}

const proofs = (id: string) => db.collection(COL).doc(id).collection("proofs");
const proofFile = (id: string, proofId: string, ext: string) => `clients/${id}/proofs/${proofId}.${ext}`;

const toProof = (id: string, d: FirebaseFirestore.DocumentData): AppProof => ({
  id,
  title: String(d.title ?? ""),
  stage: d.stage === "draft" ? "draft" : "final",
  status: (d.status ?? "sent") as ProofStatus,
  note: String(d.note ?? ""),
  at: String(d.at ?? ""),
  decidedAt: String(d.decidedAt ?? ""),
});

export async function listProofs(id: string): Promise<AppProof[]> {
  if (!CLIENT_ID.test(id)) return [];
  const snap = await proofs(id).orderBy("at", "desc").limit(40).get();
  return snap.docs.map((d) => toProof(d.id, d.data()));
}

/** 시안 한 장을 사장님 앱으로 보낸다 (그림은 가게 저장소에 따로 둠 — 사장님이 디자인 주인이 아니어도 보게) */
export async function addProof(id: string, title: string, designId: string, slot: number, img: { buf: Buffer; type: string }, brief = ""): Promise<AppProof> {
  const ref = proofs(id).doc();
  const ext = img.type === "image/png" ? "png" : img.type === "image/webp" ? "webp" : "jpg";
  await bucket.file(proofFile(id, ref.id, ext)).save(img.buf, { contentType: img.type, resumable: false, metadata: { cacheControl: "private, max-age=31536000" } });
  const row = { title: title.slice(0, 60), designId, slot, ext, status: "sent", note: "", at: new Date().toISOString(), decidedAt: "", ...(brief ? { brief } : {}) };
  await ref.set(row);
  return toProof(ref.id, row);
}

const originalFile = (id: string, proofId: string) => `clients/${id}/proofs/${proofId}-original.jpg`;

/** 기초 시안: 사장님께 보일 워터마크본과 워터마크 없는 원본을 따로 둔다. 원본은 draftOriginal 로만 읽는다 */
export async function addDraftProof(id: string, title: string, img: { marked: Buffer; original: Buffer }): Promise<AppProof> {
  const ref = proofs(id).doc();
  const save = (file: string, buf: Buffer) => bucket.file(file).save(buf, { contentType: "image/jpeg", resumable: false, metadata: { cacheControl: "private, max-age=31536000" } });
  await Promise.all([save(proofFile(id, ref.id, "jpg"), img.marked), save(originalFile(id, ref.id), img.original)]);
  const row = { title: title.slice(0, 60), designId: "", slot: 0, ext: "jpg", stage: "draft", status: "sent", note: "", at: new Date().toISOString(), decidedAt: "" };
  await ref.set(row);
  return toProof(ref.id, row);
}

/** 기초 시안 원본 (워터마크 없음). 관리자 확인을 마친 주소에서만 부른다 */
export async function draftOriginal(id: string, proofId: string): Promise<{ buf: Buffer; type: string } | null> {
  if (!CLIENT_ID.test(id) || !PROOF_ID.test(proofId)) return null;
  const [buf] = await bucket.file(originalFile(id, proofId)).download().catch(() => [null] as const);
  return buf ? { buf, type: "image/jpeg" } : null;
}

export async function proofPicture(id: string, proofId: string, paid: boolean): Promise<{ buf: Buffer; type: string } | null> {
  if (!PROOF_ID.test(proofId)) return null;
  const snap = await proofs(id).doc(proofId).get();
  if (!snap.exists || !ownerSees(toProof(snap.id, snap.data()!), paid)) return null;
  const ext = String(snap.get("ext") ?? "jpg");
  const [buf] = await bucket.file(proofFile(id, proofId, ext)).download().catch(() => [null] as const);
  return buf ? { buf, type: ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg" } : null;
}

/** 시안에 사장님 답을 적는다. 이미 좋아요한 시안은 그대로 (null) */
export async function decideProof(id: string, proofId: string, status: "approved" | "revise", note = ""): Promise<AppProof | null> {
  if (!PROOF_ID.test(proofId)) return null;
  const ref = proofs(id).doc(proofId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get("status") === "approved") return null;
    const next = { status, note: note.slice(0, 300), decidedAt: new Date().toISOString() };
    tx.update(ref, next);
    return toProof(snap.id, { ...snap.data(), ...next });
  });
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

// ── 가게별 일한 시간 (clients/{id}/work/{YYYY-MM}) ──
const workDoc = (id: string, month: string) => db.collection(COL).doc(id).collection("work").doc(month);

/** 일 한 건 세기. 기록이 실패해도 본 일은 그대로 (기록만 빠짐) */
export async function logWork(id: string, kind: WorkKind, n = 1, now = new Date()): Promise<void> {
  if (!CLIENT_ID.test(id) || n <= 0) return;
  await workDoc(id, monthKey(now))
    .set({ counts: { [kind]: FieldValue.increment(n) }, updatedAt: now.toISOString() }, { merge: true })
    .catch((err) => console.warn("[work] 기록 실패", kind, err instanceof Error ? err.message : err));
}

export async function getWork(id: string, month: string): Promise<WorkMonth> {
  const snap = await workDoc(id, month).get();
  return cleanWork(month, snap.data());
}

/** 앱 밖에서 담당자가 한 일 더하기 */
export async function addManualWork(id: string, what: string, minutes: number, now = new Date()): Promise<WorkMonth> {
  const month = monthKey(now);
  await workDoc(id, month).set({ manual: FieldValue.arrayUnion({ at: now.toISOString(), what: what.trim().slice(0, MANUAL_WHAT_MAX), minutes: Math.min(Math.max(1, Math.floor(minutes)), MANUAL_MAX_MINUTES) }), updatedAt: now.toISOString() }, { merge: true });
  return getWork(id, month);
}

/**
 * 사이트에서 가게 등록 (구글 로그인 손님). 계정 하나에 가게 하나 — 이미 이어진 가게가 있으면 그 가게를 돌려준다.
 * 담당자 가게 관리 목록에 "사이트 등록"으로 보인다.
 */
export async function registerWebShop(uid: string, v: ClientInput): Promise<Client> {
  const have = await clientOfOwner(uid);
  if (have) return have;
  const at = new Date().toISOString();
  const ref = await db.collection(COL).add({ ...v, ownerUid: uid, source: "web", invite: "", createdAt: at, updatedAt: at });
  const c = await getClient(ref.id);
  if (!c) throw new Error("register failed");
  return c;
}

/** 사장님이 사이트에서 고치는 칸만 (메뉴 · 전화 · 대표 색) */
export async function patchWebShop(id: string, v: Partial<Pick<ClientInput, "menu" | "phone" | "colors">>): Promise<void> {
  if (!CLIENT_ID.test(id)) return;
  await db.collection(COL).doc(id).set({ ...v, updatedAt: new Date().toISOString() }, { merge: true });
}
