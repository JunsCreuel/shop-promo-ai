import "server-only";
import { recordRefund, recordUsage } from "@/lib/admin/usage";
import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";
import {
  CREDIT_COST,
  FULL_TICKET_MS,
  parsePlan,
  planCard,
  type CreditAction,
  type CreditStatus,
} from "./plans";
import {
  decideTrial,
  emptyGate,
  ipKey,
  outOfCreditsMessage,
  readGate,
  trialStateOf,
} from "./trialGate";
import { rendersLeftOf, type RenderTicket } from "./rendersLeft";
import { todayIn } from "@/lib/locale/format";

/**
 * 크레딧 (서버 전용). 브라우저는 이 문서를 읽거나 쓸 수 없다 (firestore.rules 전부 거부).
 *
 * credits/{uid}       = { plan, balance, unit, createdAt, updatedAt, trial? }  — 새 가입은 로그인 때 무료 체험 문(trialGate)을 거쳐 만들고, 그 밖에는 처음 쓸 때 무료 체험 크레딧으로 만든다
 *   trial = "granted" 받음 / "waiting" 같은 연결·하루 상한 때문에 못 받음(다음 로그인 때 다시 봄) / 없음 = 예전 계정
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
/** 사진 먼저 (2026-11-25 사용자 "650크레딧 안에 넣고"): 새 홍보물 쿠폰 하나에 글자 없는 사진 한 벌(2장). 무료 체험·안내문 쿠폰에는 없음 */
export const FULL_PHOTO_SETS = 1;

/** plan 은 저장된 값 그대로 (예전 이름 lite·standard 일 수 있음) — 밖으로 내보낼 때 parsePlan 으로 읽는다 */
type CreditDoc = { plan: unknown; balance: number; unit?: number; trial?: string };
const UNIT = 100;

/** 예전(1 단위) 문서면 100 단위로 바꿔 쓴다 (거래 안에서) */
function migrate(
  tx: FirebaseFirestore.Transaction,
  ref: FirebaseFirestore.DocumentReference,
  d: CreditDoc,
): CreditDoc {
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
  return {
    plan: "free",
    balance: planCard("free").credits,
    unit: UNIT,
    createdAt: now,
    updatedAt: now,
  };
}

const GATES = "trialGate";

/**
 * 로그인 때 무료 체험 문 (2026-11-19 보안 점검 "무료 체험 반복 막기" ①+②, 계산은 trialGate.ts).
 * 새 가입: 그날 그 연결·전체 상한 안이면 무료 체험 크레딧으로, 넘으면 0크레딧 + trial "waiting" 으로 크레딧 문서를 만든다.
 * 기다리던 계정: 다시 문을 보고 자리가 있으면 그때 무료 체험 크레딧을 더한다 (요금제를 받은 계정은 기다림만 지움).
 * 예전 계정(문서가 없거나 trial 칸이 없음)은 건드리지 않는다. 관리자는 세지 않는다.
 */
export async function settleTrialOnLogin(
  user: SessionUser,
  ip: string,
  isNew: boolean,
): Promise<void> {
  if (isUnlimited(user)) return;
  const ref = db.collection(CREDITS).doc(user.uid);
  if (!isNew && (((await ref.get()).data() as CreditDoc | undefined)?.trial ?? "") !== "waiting")
    return;
  const gref = db.collection(GATES).doc(todayIn("KR"));
  await db.runTransaction(async (tx) => {
    const [snap, gsnap] = await Promise.all([tx.get(ref), tx.get(gref)]);
    const doc = snap.data() as CreditDoc | undefined;
    if (snap.exists ? doc?.trial !== "waiting" : !isNew) return;
    const now = new Date().toISOString();
    if (doc && parsePlan(doc.plan) !== "free") {
      tx.update(ref, {
        trial: FieldValue.delete(),
        trialDeniedBy: FieldValue.delete(),
        updatedAt: now,
      });
      return;
    }
    const d = decideTrial(
      gsnap.exists ? readGate(gsnap.data()) : emptyGate(),
      ipKey(ip),
      !snap.exists,
    );
    // expiresAt: 개인정보처리방침 4조 "부정 이용 방지 기록 30일" — 콘솔에서 trialGate.expiresAt TTL 을 켜면 자동으로 지워진다 (2026-12-03)
    tx.set(gref, { ...d.next, expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) });
    const credits = planCard("free").credits;
    if (!snap.exists)
      tx.create(ref, {
        ...fresh(),
        balance: d.grant ? credits : 0,
        trial: d.grant ? "granted" : "waiting",
        ...(d.grant ? {} : { trialDeniedBy: d.reason }),
      });
    else if (d.grant)
      tx.update(ref, {
        balance: (doc?.balance ?? 0) + credits,
        unit: UNIT,
        trial: "granted",
        trialDeniedBy: FieldValue.delete(),
        updatedAt: now,
      });
    else tx.update(ref, { trialDeniedBy: d.reason, updatedAt: now });
  });
}

/** 관리자 통계용: 오늘 무료 체험 문 기록 */
export async function trialGateToday() {
  const snap = await db.collection(GATES).doc(todayIn("KR")).get();
  return readGate(snap.exists ? snap.data() : undefined);
}

export async function getCreditStatus(user: SessionUser): Promise<CreditStatus> {
  if (isUnlimited(user)) return { plan: "pro", balance: 0, unlimited: true };
  const ref = db.collection(CREDITS).doc(user.uid);
  // 보통은 읽기 한 번이면 된다 (화면을 열 때마다 불리므로 빠르게). 문서가 없거나(처음) 예전 단위일 때만 거래로 만든다·바꾼다
  const cur = (await ref.get()).data() as CreditDoc | undefined;
  if (cur && cur.unit === UNIT)
    return withTrial(
      { plan: parsePlan(cur.plan), balance: cur.balance, unlimited: false },
      cur.trial,
    );
  const doc = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return migrate(tx, ref, snap.data() as CreditDoc);
    const d = fresh();
    tx.create(ref, d);
    return d;
  });
  return withTrial(
    { plan: parsePlan(doc.plan), balance: doc.balance, unlimited: false },
    (doc as CreditDoc).trial,
  );
}

/** 체험 계정이면 체험 상태(받음 · 하루 상한으로 대기)를 같이 (P-008, 화면이 "다 씀"과 "대기"를 가르게) */
function withTrial(s: CreditStatus, raw: unknown): CreditStatus {
  const trial = s.plan === "free" ? trialStateOf(raw) : undefined;
  return trial ? { ...s, trial } : s;
}

/** 이번 요청에서 뺀 것 (실패하면 refund 에 그대로 넘긴다) */
export type Charge = {
  action?: CreditAction;
  credits: number;
  ticket?: { id: string; kind: "design" | "image" | "review" | "render" };
  status: CreditStatus;
  newTicket?: string;
};

/**
 * 크레딧을 뺀다. 모자라면 402.
 * design·image·review(AI 검수) 는 쿠폰(ticket)이 있으면 무료. analyze 는 새 디자인 쿠폰을 만들어 돌려준다.
 * ticketOnly = 쿠폰으로 무료일 때만 진행 (자동으로 시작하는 작업이 손님 모르게 크레딧을 쓰지 않게). 쿠폰을 못 쓰면 409.
 */
export async function chargeCredits(
  user: SessionUser,
  action: CreditAction,
  ticketId?: string,
  opts: { ticketOnly?: boolean } = {},
): Promise<Charge> {
  if (isUnlimited(user)) {
    await recordUsage(user, action);
    return { action, credits: 0, status: { plan: "pro", balance: 0, unlimited: true } };
  }

  if (
    (action === "design" ||
      action === "image" ||
      action === "imageSet" ||
      action === "review" ||
      action === "redraw") &&
    ticketId &&
    /^[A-Za-z0-9_-]{10,40}$/.test(ticketId)
  ) {
    const kind = action === "imageSet" ? "image" : action === "redraw" ? "render" : action;
    const tref = db.collection(TICKETS).doc(ticketId);
    const used = await db.runTransaction(async (tx) => {
      const snap = await tx.get(tref);
      const t = snap.data() as
        | {
            uid?: string;
            design?: boolean;
            image?: boolean;
            review?: boolean;
            imagesLeft?: number;
            rendersLeft?: number;
            use?: "full" | "blog";
            expiresAt?: number;
          }
        | undefined;
      if (!t || t.uid !== user.uid || (t.expiresAt ?? 0) < Date.now()) return false;
      // 새 홍보물(전체 렌더) 쿠폰: 처음 그리는 4장(무료 체험 2장)까지 무료 (2026-11-19)
      if (kind === "render") {
        // 예전 블로그 사진 쿠폰(use "blog")으로 홍보물을 그리지 않게 (그림 원가가 달라서)
        if ((t.use ?? "full") !== "full") return false;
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
      return {
        action,
        credits: 0,
        ticket: { id: ticketId, kind },
        status: await getCreditStatus(user),
      };
    }
  }

  if (opts.ticketOnly)
    throw new HttpError(409, "invalid_request", "무료로 쓸 수 있는 횟수를 이미 썼어요.");
  const cost = CREDIT_COST[action];
  const ref = db.collection(CREDITS).doc(user.uid);
  const status = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const raw = snap.data() as CreditDoc | undefined;
    // 예전(1 단위) 문서면 100 단위로 바꿔서 계산하고 같이 저장한다
    const cur = raw
      ? { ...raw, balance: raw.unit === UNIT ? raw.balance : Math.round(raw.balance * UNIT) }
      : fresh();
    if (cur.balance < cost)
      throw new HttpError(402, "quota_exceeded", outOfCreditsMessage(cur.trial));
    const balance = cur.balance - cost;
    if (snap.exists) tx.update(ref, { balance, unit: UNIT, updatedAt: new Date().toISOString() });
    else tx.create(ref, { ...fresh(), balance });
    return { plan: parsePlan(cur.plan), balance, unlimited: false };
  });

  let newTicket: string | undefined;
  // 새 홍보물(전체 렌더)은 처음 그리는 장수만큼 다시 그리기 쿠폰을 준다 (4장, 무료 체험 2장)
  if (action === "full" || action === "fullTrial" || action === "fullNotice") {
    newTicket = randomBytes(18).toString("base64url");
    // 7일 (2026-11-24 ③: 나머지 2장은 원할 때, 나중에 다시 열어도 무료)
    await db
      .collection(TICKETS)
      .doc(newTicket)
      .set({
        uid: user.uid,
        rendersLeft: action === "full" ? FULL_RENDERS : TRIAL_RENDERS,
        ...(action === "full" ? { photoSets: FULL_PHOTO_SETS } : {}),
        expiresAt: Date.now() + FULL_TICKET_MS,
      });
  }
  // 새 디자인·카드뉴스는 첫 사진 쿠폰을 같이 준다
  if (action === "analyze" || action === "cards") {
    newTicket = randomBytes(18).toString("base64url");
    await db
      .collection(TICKETS)
      .doc(newTicket)
      .set({
        uid: user.uid,
        design: true,
        image: true,
        imagesLeft: TICKET_IMAGES,
        review: true,
        expiresAt: Date.now() + TICKET_MS,
      });
  }
  await recordUsage(user, action, cost);
  return { action, credits: cost, status, newTicket };
}

/**
 * 사진 먼저 사진 한 벌을 쿠폰에서 쓴다 (2026-11-25). 관리자는 세지 않음. 쿠폰이 없거나 다 썼으면 ok false (화면은 사진 없이 이어 간다).
 * ticket = 돌려줄 때 쓸 쿠폰 id (관리자는 null)
 */
export async function spendPhotoSet(
  user: SessionUser,
  ticketId?: string,
): Promise<{ ok: true; ticket: string | null } | { ok: false }> {
  if (isUnlimited(user)) return { ok: true, ticket: null };
  if (!ticketId || !/^[A-Za-z0-9_-]{10,40}$/.test(ticketId)) return { ok: false };
  const ref = db.collection(TICKETS).doc(ticketId);
  const ok = await db.runTransaction(async (tx) => {
    const t = (await tx.get(ref)).data() as
      { uid?: string; photoSets?: number; use?: string; expiresAt?: number } | undefined;
    if (!t || t.uid !== user.uid || (t.expiresAt ?? 0) < Date.now() || (t.use ?? "full") !== "full")
      return false;
    if (typeof t.photoSets !== "number" || t.photoSets <= 0) return false;
    tx.update(ref, { photoSets: t.photoSets - 1 });
    return true;
  });
  return ok ? { ok: true, ticket: ticketId } : { ok: false };
}

/** 사진 한 벌이 다 실패했을 때 쿠폰에 되돌린다 */
export async function refundPhotoSet(ticketId: string | null): Promise<void> {
  if (!ticketId) return;
  await db
    .collection(TICKETS)
    .doc(ticketId)
    .update({ photoSets: FieldValue.increment(1) })
    .catch((err) =>
      console.error("[credits] 사진 한 벌 돌려주기 실패", err instanceof Error ? err.message : ""),
    );
}

/** AI 호출이 실패했을 때 돌려준다 (뺀 크레딧·쓴 쿠폰). 실제로 돌려줬으면 true (로그용, 실패해도 던지지 않음) */
export async function refundCredits(user: SessionUser, charge: Charge): Promise<boolean> {
  if (charge.action) await recordRefund(user, charge.action, charge.credits);
  try {
    if (charge.credits > 0) {
      await db
        .collection(CREDITS)
        .doc(user.uid)
        .update({
          balance: FieldValue.increment(charge.credits),
          updatedAt: new Date().toISOString(),
        });
    }
    if (charge.ticket?.kind === "image")
      await db
        .collection(TICKETS)
        .doc(charge.ticket.id)
        .update({ image: true, imagesLeft: FieldValue.increment(1) });
    else if (charge.ticket?.kind === "render")
      await db
        .collection(TICKETS)
        .doc(charge.ticket.id)
        .update({ rendersLeft: FieldValue.increment(1) });
    else if (charge.ticket)
      await db
        .collection(TICKETS)
        .doc(charge.ticket.id)
        .update({ [charge.ticket.kind]: true });
    return true;
  } catch (err) {
    console.error(
      "[credits] 돌려주기 실패",
      user.uid,
      charge.credits,
      err instanceof Error ? err.message : "",
    );
    return false;
  }
}

/** 응답에 실을 남은 크레딧 (화면 위 숫자를 바꾸려고) */
export function creditsForResponse(c: Charge): { credits: number | null } {
  return { credits: c.status.unlimited ? null : c.status.balance };
}

/** 새 홍보물 쿠폰의 남은 칸 수 (P-008 R3, rendersLeft.ts). 관리자·쿠폰 없음 = null (화면이 "사용"을 붙이지 않음/모름) */
export async function ticketRendersLeft(
  user: SessionUser,
  ticketId?: string,
): Promise<number | null> {
  if (isUnlimited(user) || !ticketId || !/^[A-Za-z0-9_-]{10,40}$/.test(ticketId)) return null;
  const t = (await db.collection(TICKETS).doc(ticketId).get()).data() as RenderTicket | undefined;
  return rendersLeftOf(t, user.uid, Date.now());
}
