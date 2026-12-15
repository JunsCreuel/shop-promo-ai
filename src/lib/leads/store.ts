import "server-only";
import { db } from "@/lib/firebase/admin";
import { isLeadStatus, leadClosed, type LeadKind, type LeadStatus } from "./leads";

/** 관리 서비스 상담 신청 (컬렉션 leads). 개인정보처리방침 = lib/leads/leads.ts LEAD_ITEMS · LEAD_KEEP */
const COL = "leads";
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export type LeadInput = { kind: LeadKind; name: string; phone: string; shop: string; industry: string; area: string; note: string; channels: string[] };
/** doneAt = 상담을 마친 때 (연락함 · 보류로 바꾼 때). 보관 기한 1년을 여기서부터 센다 */
export type Lead = LeadInput & { id: string; createdAt: number; doneAt: number | null; status: LeadStatus };

export async function addLead(input: LeadInput): Promise<void> {
  await db.collection(COL).add({ ...input, status: "new", createdAt: Date.now(), doneAt: null });
}

export async function listLeads(): Promise<Lead[]> {
  const snap = await db.collection(COL).orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((d) => {
    const v = d.data();
    const doneAt: number | null = v.doneAt ?? null;
    return {
      id: d.id,
      kind: v.kind === "brand" ? "brand" : "shop",
      name: v.name ?? "",
      phone: v.phone ?? "",
      shop: v.shop ?? "",
      industry: v.industry ?? "",
      area: v.area ?? "",
      note: v.note ?? "",
      channels: Array.isArray(v.channels) ? v.channels.filter((x: unknown): x is string => typeof x === "string") : [],
      createdAt: v.createdAt ?? 0,
      doneAt,
      // 상태 칸이 생기기 전 신청: 상담 완료로 표시했던 것은 연락함으로 읽는다
      status: isLeadStatus(v.status) ? v.status : doneAt ? "contacted" : "new",
    };
  });
}

/** 관리자 메뉴 옆 숫자: 아직 연락하지 않은 신청 */
export async function leadsNew(): Promise<number> {
  const snap = await db.collection(COL).where("status", "==", "new").count().get();
  return snap.data().count;
}

export async function setLeadStatus(id: string, status: LeadStatus): Promise<number | null> {
  const doneAt = leadClosed(status) ? Date.now() : null;
  await db.collection(COL).doc(id).update({ status, doneAt });
  return doneAt;
}

export async function deleteLead(id: string): Promise<void> {
  await db.collection(COL).doc(id).delete();
}

/** 상담을 마친 지 1년 지난 신청 지우기 (신규 · 계약은 doneAt 이 비어 있어 남는다) */
export async function deleteOldLeads(): Promise<void> {
  const snap = await db.collection(COL).where("doneAt", "<", Date.now() - YEAR_MS).limit(200).get();
  await Promise.all(snap.docs.map((d) => d.ref.delete()));
}
