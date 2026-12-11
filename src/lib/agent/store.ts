import "server-only";
import { db } from "@/lib/firebase/admin";
import { CLIENT_ID } from "@/lib/clients/clients";
import { applyMenu, type ShopChange } from "@/lib/clients/proofs";
import type { AgentStore, PendingAction, RunLog, Turn } from "./types";

/**
 * 가게마다 두뇌가 남기는 것 (모두 clients/{id} 아래 → 가게를 지우면 같이 지워진다, store.deleteClient 의 recursiveDelete).
 * - agentTurns: 사장님 말 · 두뇌 답 (글만. 다음 대화의 맥락)
 * - agentState/memo: 오래 기억할 메모 (사장님이 정한 규칙 · 취향 · 지난 홍보)
 * - agentState/summary: 최근 말보다 오래된 대화의 요약 (brain.foldOld)
 * - agentActions: 사장님 확인을 기다리는 일
 * - agentRuns: 실행 기록 (단계 수 · 부른 도구 · 원가)
 */
const client = (id: string) => {
  if (!CLIENT_ID.test(id)) throw new Error("bad client id");
  return db.collection("clients").doc(id);
};
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v ?? null));

export const MEMO_MAX = 20;
export const MEMO_LINE_MAX = 120;

function toAction(id: string, d: FirebaseFirestore.DocumentData): PendingAction {
  const s = d.status;
  return {
    id,
    tool: String(d.tool ?? ""),
    input: d.input ?? null,
    summary: String(d.summary ?? ""),
    status: s === "done" || s === "no" || s === "failed" ? s : "pending",
    at: String(d.at ?? ""),
    decidedAt: String(d.decidedAt ?? ""),
    result: String(d.result ?? ""),
  };
}

function toTurn(x: FirebaseFirestore.DocumentData): Turn {
  const t: Turn = { role: x.role === "owner" ? "owner" : "brain", text: String(x.text ?? ""), at: String(x.at ?? "") };
  if (x.proactive) t.proactive = true;
  if (Array.isArray(x.actions) && x.actions.length) t.actions = x.actions.map(String);
  if (x.proof) t.proof = String(x.proof);
  if (x.draft) t.draft = String(x.draft);
  return t;
}

export const SUMMARY_MAX = 1200;

export const firestoreStore: AgentStore = {
  async recentTurns(id, limit) {
    const snap = await client(id).collection("agentTurns").orderBy("at", "desc").limit(limit).get();
    return snap.docs.map((d) => toTurn(d.data())).reverse();
  },
  async turnsAfter(id, at, limit) {
    const snap = await client(id).collection("agentTurns").where("at", ">", at).orderBy("at", "asc").limit(limit).get();
    return snap.docs.map((d) => toTurn(d.data()));
  },
  async summary(id) {
    const snap = await client(id).collection("agentState").doc("summary").get();
    return { text: String(snap.get("text") ?? ""), upTo: String(snap.get("upTo") ?? "") };
  },
  async setSummary(id, v) {
    await client(id).collection("agentState").doc("summary").set({ text: v.text.slice(0, SUMMARY_MAX), upTo: v.upTo, updatedAt: new Date().toISOString() });
  },
  async addTurn(id, t) {
    await client(id).collection("agentTurns").add(plain({ ...t, text: t.text.slice(0, 2000) }));
  },
  async memo(id) {
    const snap = await client(id).collection("agentState").doc("memo").get();
    const notes = snap.get("notes");
    return Array.isArray(notes) ? notes.map(String) : [];
  },
  async setMemo(id, notes) {
    const clean = notes.map((n) => n.trim().slice(0, MEMO_LINE_MAX)).filter(Boolean).slice(-MEMO_MAX);
    await client(id).collection("agentState").doc("memo").set({ notes: clean, updatedAt: new Date().toISOString() });
  },
  async addAction(id, a) {
    const ref = client(id).collection("agentActions").doc();
    const row = plain({ ...a, status: "pending", at: new Date().toISOString(), decidedAt: "", result: "" });
    await ref.set(row);
    return toAction(ref.id, row);
  },
  async takeAction(id, actionId, ok) {
    if (!CLIENT_ID.test(actionId)) return null;
    const ref = client(id).collection("agentActions").doc(actionId);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("status") !== "pending") return null;
      const next = { status: ok ? "done" : "no", decidedAt: new Date().toISOString() };
      tx.update(ref, next);
      return toAction(snap.id, { ...snap.data(), ...next });
    });
  },
  async finishAction(id, actionId, status, result) {
    await client(id).collection("agentActions").doc(actionId).update({ status, result: result.slice(0, 300) });
  },
  async addRun(id, log: RunLog) {
    await client(id).collection("agentRuns").add(plain(log));
  },
};

/** 사장님이 확인한 가게 정보 바꾸기를 가게 문서에 넣는다 (앱 대화의 store.answerChange 와 같은 규칙: 메뉴는 같은 이름 줄의 가격만) */
export async function applyShopChange(id: string, change: ShopChange): Promise<boolean> {
  const ref = client(id);
  return db.runTransaction(async (tx) => {
    const c = await tx.get(ref);
    if (!c.exists) return false;
    tx.set(
      ref,
      {
        ...(change.menu?.length ? { menu: applyMenu(String(c.get("menu") ?? ""), change.menu) } : {}),
        ...(change.phone ? { phone: change.phone } : {}),
        ...(change.address ? { address: change.address } : {}),
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
    return true;
  });
}
