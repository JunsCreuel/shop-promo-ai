import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { sha256Hex } from "@/lib/security/hash";
import { formatPhone } from "@/lib/locale/format";
import { DEFAULT_COUNTRY, DEFAULT_LANGUAGE, type Country, type Language } from "@/lib/locale/locales";
import type { EventFacts, EventInput, StoreForm, StoreInput } from "./schema";

/**
 * 행사 홍보 세트의 저장소 (서버 전용, 2026-11-13).
 *
 *   stores/{storeId}                 가게 하나. 사용자 계정이 아니라 가게 단위 (나중에 한 사람이 여러 가게를 대신 관리)
 *     memberUids: [uid…]             이 가게를 다룰 수 있는 사람 (지금은 만든 사람 하나)
 *     country "KR" · language "ko"   지금은 한국·한국어 고정
 *   stores/{storeId}/events/{id}     행사 하나 (매번 새로 입력)
 *     input  = 검사를 통과한 입력값 (가격은 숫자, 날짜는 YYYY-MM-DD)
 *     facts  = 결과 문구에 그대로 들어가야 하는 값의 표기 (2단계 검증 기준, schema.ts buildFacts)
 *
 * 예전 랜딩페이지 시절의 shops/{shopId} 와는 따로다 (섞지 않음).
 * Firestore 규칙은 화면에서 직접 읽고 쓰는 것을 모두 막아 두었고(firestore.rules), 여기 서버 코드만 쓴다.
 */

const STORES = "stores";
const EVENTS = "events";

export type StoreDoc = StoreInput & {
  country: Country;
  language: Language;
  industry: "beauty";
  ownerUid: string;
  memberUids: string[];
  createdAt: string;
  updatedAt: string;
};

export type EventDoc = {
  kind: EventInput["kind"];
  status: "draft" | "planned";
  input: EventInput;
  facts: EventFacts;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  /** 2단계: 마지막으로 통과한 세트 기획 결과 (채널 → 칸 → 글) */
  plan?: Record<string, Record<string, string | string[]>>;
  planAt?: string;
  planVersion?: string;
};

/** 이 사람이 다루는 가게 하나 (지금은 한 사람 = 가게 하나). 없으면 null */
export async function findStoreForUser(uid: string): Promise<({ id: string } & StoreDoc) | null> {
  const snap = await db.collection(STORES).where("memberUids", "array-contains", uid).limit(1).get();
  const doc = snap.docs[0];
  return doc ? { id: doc.id, ...(doc.data() as StoreDoc) } : null;
}

/** 화면 양식에 다시 채울 모양 (전화는 하이픈 넣어서) */
export function storeToForm(s: StoreDoc): StoreForm {
  return { name: s.name, area: s.area, phone: formatPhone(s.phone, s.country), address: s.address ?? "", naverBookingUrl: s.naverBookingUrl ?? "", features: s.features ?? [] };
}

// ── 2.1: 시술 정보 (시술별로 한 번 저장하고 다음 행사에서 불러옴) ──

const TREATMENTS = "treatments";

/** stores/{storeId}/treatments/{이름 해시} = 시술 이름·정가·소요 시간·관리 순서·추천 대상 (행사가는 행사마다 달라 저장 안 함) */
export type SavedTreatment = { name: string; regularPrice: number | null; durationMin: number | null; steps: string[]; recommend: string; updatedAt: string };

const treatmentKey = (name: string) => sha256Hex(name.replace(/\s+/g, "").toLowerCase()).slice(0, 32);

export async function saveTreatmentCatalog(storeId: string, treatments: EventInput["treatments"]): Promise<void> {
  const col = db.collection(STORES).doc(storeId).collection(TREATMENTS);
  const now = new Date().toISOString();
  const batch = db.batch();
  for (const t of treatments) {
    const doc: SavedTreatment = { name: t.name, regularPrice: t.regularPrice, durationMin: t.durationMin, steps: t.steps, recommend: t.recommend, updatedAt: now };
    batch.set(col.doc(treatmentKey(t.name)), doc);
  }
  await batch.commit();
}

export async function listTreatments(storeId: string, limit = 20): Promise<SavedTreatment[]> {
  const snap = await db.collection(STORES).doc(storeId).collection(TREATMENTS).orderBy("updatedAt", "desc").limit(limit).get();
  return snap.docs.map((d) => d.data() as SavedTreatment);
}

export const EVENT_ID_RE = /^[A-Za-z0-9]{10,40}$/;

/**
 * 가게 정보를 만들거나 고치고, 행사를 저장한다 (한 트랜잭션).
 * eventId 가 있으면 그 행사를 고친다 — 이 사람 가게 아래에 있는 행사일 때만 (없거나 남의 것이면 새로 만든다).
 */
export async function saveStoreAndEvent(uid: string, store: StoreInput, event: EventInput, facts: EventFacts, eventId?: string): Promise<{ storeId: string; eventId: string }> {
  const now = new Date().toISOString();
  return db.runTransaction(async (tx) => {
    const found = await tx.get(db.collection(STORES).where("memberUids", "array-contains", uid).limit(1));
    const storeRef = found.docs[0]?.ref ?? db.collection(STORES).doc();
    // 고칠 행사: 이 사람 가게가 이미 있고, 그 아래에 있는 행사 id 일 때만
    const existingRef = found.docs[0] && eventId && EVENT_ID_RE.test(eventId) ? storeRef.collection(EVENTS).doc(eventId) : null;
    const existing = existingRef ? await tx.get(existingRef) : null;

    if (found.docs[0]) {
      tx.update(storeRef, { ...store, updatedAt: now });
    } else {
      const doc: StoreDoc = { ...store, country: DEFAULT_COUNTRY, language: DEFAULT_LANGUAGE, industry: "beauty", ownerUid: uid, memberUids: [uid], createdAt: now, updatedAt: now };
      tx.set(storeRef, doc);
    }

    if (existingRef && existing?.exists) {
      // 행사 내용이 바뀌면 예전 세트 기획은 맞지 않으므로 지운다 (기록 plans/ 는 남음)
      tx.update(existingRef, { input: event, facts, status: "draft", plan: FieldValue.delete(), planAt: FieldValue.delete(), planVersion: FieldValue.delete(), updatedBy: uid, updatedAt: now });
      return { storeId: storeRef.id, eventId: existingRef.id };
    }
    const fresh = storeRef.collection(EVENTS).doc();
    const doc: EventDoc = { kind: event.kind, status: "draft", input: event, facts, createdBy: uid, updatedBy: uid, createdAt: now, updatedAt: now };
    tx.set(fresh, doc);
    return { storeId: storeRef.id, eventId: fresh.id };
  });
}

// ── 2단계: 세트 기획 결과 ──

const PLANS = "plans";

/** 이 사람 가게 아래의 행사 하나 (가게도 같이). 남의 행사·없는 행사면 null */
export async function getEventForUser(uid: string, eventId: string): Promise<{ storeId: string; store: StoreDoc; event: EventDoc } | null> {
  if (!EVENT_ID_RE.test(eventId)) return null;
  const store = await findStoreForUser(uid);
  if (!store) return null;
  const snap = await db.collection(STORES).doc(store.id).collection(EVENTS).doc(eventId).get();
  if (!snap.exists) return null;
  const { id: storeId, ...storeDoc } = store;
  return { storeId, store: storeDoc, event: snap.data() as EventDoc };
}

/** 세트 기획 한 번의 기록 (성공·실패 모두, 원가 포함). 성공이면 행사 문서의 plan 도 바꾼다 */
export type PlanRecord = {
  ok: boolean;
  reason: "ok" | "failed" | "refusal" | "api";
  plan: Record<string, unknown> | null;
  failures: { code: string; channel?: string; field?: string; detail?: string }[];
  attempts: number;
  costUsd: number;
  ms: number;
  promptVersion: string;
  model: string;
  by: string;
  at: string;
};

export async function savePlanRecord(storeId: string, eventId: string, rec: PlanRecord, facts: EventFacts): Promise<void> {
  const ref = db.collection(STORES).doc(storeId).collection(EVENTS).doc(eventId);
  const batch = db.batch();
  batch.set(ref.collection(PLANS).doc(), rec);
  const patch: Record<string, unknown> = { facts, updatedAt: rec.at };
  if (rec.ok) Object.assign(patch, { plan: rec.plan, planAt: rec.at, planVersion: rec.promptVersion, status: "planned" });
  batch.update(ref, patch);
  await batch.commit();
}

/** ③-2 피드 이미지 마무리 렌더 한 번의 기록 (성공·실패 모두, 원가·시간·대조 결과). 그림 자체는 저장하지 않는다 */
export type ImageRecord = {
  ok: boolean;
  reason: "ok" | "text" | "api" | "empty";
  tries: number;
  checked: boolean;
  detail: { missing: string[]; extraNumbers: string[] } | null;
  costUsd: number;
  ms: number;
  promptVersion: string;
  model: string;
  by: string;
  at: string;
};

export async function saveImageRecord(storeId: string, eventId: string, rec: ImageRecord): Promise<void> {
  await db.collection(STORES).doc(storeId).collection(EVENTS).doc(eventId).collection("images").doc().set(rec);
}
