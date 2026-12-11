import "server-only";
import { db } from "@/lib/firebase/admin";
import type { LeadKind } from "./leads";

/** 관리 서비스 상담 신청 (컬렉션 leads). 개인정보처리방침 = lib/leads/leads.ts LEAD_ITEMS · LEAD_KEEP */
const COL = "leads";
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export type LeadInput = {
  kind: LeadKind;
  name: string;
  phone: string;
  shop: string;
  industry: string;
  area: string;
  note: string;
};
export type Lead = LeadInput & { id: string; createdAt: number; doneAt: number | null };

export async function addLead(input: LeadInput): Promise<void> {
  await db.collection(COL).add({ ...input, createdAt: Date.now(), doneAt: null });
}

export async function listLeads(): Promise<Lead[]> {
  const snap = await db.collection(COL).orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((d) => {
    const v = d.data();
    return {
      id: d.id,
      kind: v.kind === "brand" ? "brand" : "shop",
      name: v.name ?? "",
      phone: v.phone ?? "",
      shop: v.shop ?? "",
      industry: v.industry ?? "",
      area: v.area ?? "",
      note: v.note ?? "",
      createdAt: v.createdAt ?? 0,
      doneAt: v.doneAt ?? null,
    };
  });
}

export async function setLeadDone(id: string, done: boolean): Promise<void> {
  await db
    .collection(COL)
    .doc(id)
    .update({ doneAt: done ? Date.now() : null });
}

export async function deleteLead(id: string): Promise<void> {
  await db.collection(COL).doc(id).delete();
}

/** 상담을 마친 지 1년 지난 신청 지우기 (계약한 가게는 관리자가 상담 완료를 풀어 두면 남음) */
export async function deleteOldLeads(): Promise<void> {
  const snap = await db
    .collection(COL)
    .where("doneAt", "<", Date.now() - YEAR_MS)
    .limit(200)
    .get();
  await Promise.all(snap.docs.map((d) => d.ref.delete()));
}
