import "server-only";
import { recordRefund, recordUsage } from "@/lib/admin/usage";
import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";
import { CREDIT_COST, parsePlan, planCard, type CreditAction, type CreditStatus } from "./plans";

/**
 * 크레딧 (서버 전용). 브라우저는 이 문서를 읽거나 쓸 수 없다 (firestore.rules 전부 거부).
 *
 * credits/{uid}       = { plan, balance, unit, createdAt, updatedAt }  — 처음 쓸 때 무료 체험 크레딧으로 만든다
 *   unit = 100: 크레딧 100 단위로 바꾼 뒤(2026-10-23)의 문서. 없으면 예전 문서라 읽을 때 balance ×100 으로 한 번 바꾼다
 * creditTickets/{id}  = { uid, design, image, expiresAt }       — 새 디자인 쿠폰: 분석(200크레딧) 뒤 첫 설계·첫 사진은 무료
 *
 * - 관리자(role manager, MANAGER_EMAILS)는 세지 않는다.
 * - AI 호출이 실패하면 refund 로 돌려준다.
 */

const CREDITS = "credits";
const TICKETS = "creditTickets";
const TICKET_MS = 30 * 60 * 1000;
/** 새 디자인 쿠폰 하나로 무료인 사진 요청 수 (시안 4장을 스타일마다 따로 만든다) */
const TICKET_IMAGES = 4;
/** 새 홍보물(전체 렌더) 쿠폰으로 무료로 그리는 장수: 서로 다른 기법 4장, 무료 체험은 2장 (2026-11-19 사용자 결정) */
export const FULL_RENDERS = 4;
export const TRIAL_RENDERS = 2;

/** plan 은 저장된 값 그대로 (예전 이름 lite·standard 일 수 있음) — 밖으로 내보낼 때 parsePlan 으로 읽는다 */
type CreditDoc = { plan: unknown; balance: number; unit?: number };
const UNIT = 100;

/** 예전(1 단위) 문서면 100 단위로 바꿔 쓴다 (거래 안에서) */
function migrate(tx: FirebaseFirestore.Transaction, ref: FirebaseFirestore.DocumentReference, d: CreditDoc): CreditDoc {
  if (d.unit === UNIT) return d;
  const next = { ...d, balance: Math.round(d.balance * UNIT), unit: UNIT };
  tx.update(ref, { balance: next.balance, unit: UNIT, updatedAt: new Date().toISOString() });
  return next;
}

function isUnlimited(user: SessionUser): boolean {
  return user.role === "manager";
}

function fresh(): CreditDoc & { createdAt: string; updatedAt: string } {
  const now = new Date().toISOString();
  return { plan: "free", balance: planCard("free").credits, unit: UNIT, createdAt: now, updatedAt: now };
}

export async function getCreditStatus(user: SessionUser): Promise<CreditStatus> {
  if (isUnlimited(user)) return { plan: "pro", balance: 0, unlimited: true };
  const ref = db.collection(CREDITS).doc(user.uid);
  // 보통은 읽기 한 번이면 된다 (화면을 열 때마다 불리므로 빠르게). 문서가 없거나(처음) 예전 단위일 때만 거래로 만든다·바꾼다
  const cur = (await ref.get()).data() as CreditDoc | undefined;
  if (cur && cur.unit === UNIT) return { plan: parsePlan(cur.plan), balance: cur.balance, unlimited: false };
  const doc = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return migrate(tx, ref, snap.data() as CreditDoc);
    const d = fresh();
    tx.create(ref, d);
    return d;
  });
  return { plan: parsePlan(doc.plan), balance: doc.balance, unlimited: false };
}

/** 이번 요청에서 뺀 것 (실패하면 refund 에 그대로 넘긴다) */
export type Charge = { action?: CreditAction; credits: number; ticket?: { id: string; kind: "design" | "image" | "review" | "finish" | "render" }; status: CreditStatus; newTicket?: string };

/**
 * 크레딧을 뺀다. 모자라면 402.
 * design·image·review(AI 검수)·finish(3D 마무리 렌더 1번) 는 쿠폰(ticket)이 있으면 무료. analyze 는 새 디자인 쿠폰을 만들어 돌려준다.
 * ticketOnly = 쿠폰으로 무료일 때만 진행 (자동으로 시작하는 작업이 손님 모르게 크레딧을 쓰지 않게). 쿠폰을 못 쓰면 409.
 */
export async function chargeCredits(user: SessionUser, action: CreditAction, ticketId?: string, opts: { ticketOnly?: boolean } = {}): Promise<Charge> {
  if (isUnlimited(user)) {
    await recordUsage(user, action);
    return { action, credits: 0, status: { plan: "pro", balance: 0, unlimited: true } };
  }

  if ((action === "design" || action === "image" || action === "imageSet" || action === "review" || action === "finish" || action === "redraw") && ticketId && /^[A-Za-z0-9_-]{10,40}$/.test(ticketId)) {
    const kind = action === "imageSet" ? "image" : action === "redraw" ? "render" : action;
    const tref = db.collection(TICKETS).doc(ticketId);
    const used = await db.runTransaction(async (tx) => {
      const snap = await tx.get(tref);
      const t = snap.data() as { uid?: string; design?: boolean; image?: boolean; review?: boolean; finish?: boolean; imagesLeft?: number; rendersLeft?: number; expiresAt?: number } | undefined;
      if (!t || t.uid !== user.uid || (t.expiresAt ?? 0) < Date.now()) return false;
      // 새 홍보물(전체 렌더) 쿠폰: 처음 그리는 4장(무료 체험 2장)까지 무료 (2026-11-19)
      if (kind === "render") {
        if (typeof t.rendersLeft !== "number" || t.rendersLeft <= 0) return false;
        tx.update(tref, { rendersLeft: t.rendersLeft - 1 });
        return true;
      }
      // 새 디자인 쿠폰은 사진 요청 4번(서로 다른 스타일 시안 4장)까지 무료 (예전 쿠폰은 image 한 번)
      if (kind === "image" && typeof t.imagesLeft === "number") {
        if (t.imagesLeft <= 0) return false;
        tx.update(tref, { imagesLeft: t.imagesLeft - 1, image: t.imagesLeft - 1 > 0 });
        return true;
      }
      if (!t[kind]) return false;
      tx.update(tref, { [kind]: false });
      return true;
    });
    if (used) {
      await recordUsage(user, action);
      return { action, credits: 0, ticket: { id: ticketId, kind }, status: await getCreditStatus(user) };
    }
  }

  if (opts.ticketOnly) throw new HttpError(409, "invalid_request", "무료로 쓸 수 있는 횟수를 이미 썼어요.");
  const cost = CREDIT_COST[action];
  const ref = db.collection(CREDITS).doc(user.uid);
  const status = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const raw = snap.data() as CreditDoc | undefined;
    // 예전(1 단위) 문서면 100 단위로 바꿔서 계산하고 같이 저장한다
    const cur = raw ? { ...raw, balance: raw.unit === UNIT ? raw.balance : Math.round(raw.balance * UNIT) } : fresh();
    if (cur.balance < cost) throw new HttpError(402, "quota_exceeded", "크레딧이 부족해요.");
    const balance = cur.balance - cost;
    if (snap.exists) tx.update(ref, { balance, unit: UNIT, updatedAt: new Date().toISOString() });
    else tx.create(ref, { ...fresh(), balance });
    return { plan: parsePlan(cur.plan), balance, unlimited: false };
  });

  let newTicket: string | undefined;
  // 새 홍보물(전체 렌더)은 처음 그리는 장수만큼 다시 그리기 쿠폰을 준다 (4장, 무료 체험 2장)
  if (action === "full" || action === "fullTrial") {
    newTicket = randomBytes(18).toString("base64url");
    await db.collection(TICKETS).doc(newTicket).set({ uid: user.uid, rendersLeft: action === "full" ? FULL_RENDERS : TRIAL_RENDERS, expiresAt: Date.now() + TICKET_MS });
  }
  // 새 디자인·카드뉴스는 첫 사진 쿠폰을 같이 준다
  if (action === "analyze" || action === "cards") {
    newTicket = randomBytes(18).toString("base64url");
    await db.collection(TICKETS).doc(newTicket).set({ uid: user.uid, design: true, image: true, imagesLeft: TICKET_IMAGES, review: true, finish: true, expiresAt: Date.now() + TICKET_MS });
  }
  await recordUsage(user, action, cost);
  return { action, credits: cost, status, newTicket };
}

/** AI 호출이 실패했을 때 돌려준다 (뺀 크레딧·쓴 쿠폰) */
export async function refundCredits(user: SessionUser, charge: Charge): Promise<void> {
  if (charge.action) await recordRefund(user, charge.action, charge.credits);
  try {
    if (charge.credits > 0) {
      await db.collection(CREDITS).doc(user.uid).update({ balance: FieldValue.increment(charge.credits), updatedAt: new Date().toISOString() });
    }
    if (charge.ticket?.kind === "image") await db.collection(TICKETS).doc(charge.ticket.id).update({ image: true, imagesLeft: FieldValue.increment(1) });
    else if (charge.ticket?.kind === "render") await db.collection(TICKETS).doc(charge.ticket.id).update({ rendersLeft: FieldValue.increment(1) });
    else if (charge.ticket) await db.collection(TICKETS).doc(charge.ticket.id).update({ [charge.ticket.kind]: true });
  } catch (err) {
    console.error("[credits] 돌려주기 실패", user.uid, charge.credits, err instanceof Error ? err.message : "");
  }
}

/** 응답에 실을 남은 크레딧 (화면 위 숫자를 바꾸려고) */
export function creditsForResponse(c: Charge): { credits: number | null } {
  return { credits: c.status.unlimited ? null : c.status.balance };
}
