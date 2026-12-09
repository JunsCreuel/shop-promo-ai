import "server-only";
import { db } from "@/lib/firebase/admin";
import { type Client, type ClientInput, CLIENT_ID } from "./clients";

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
