import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { db, bucket } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";
import { getCreditStatus } from "@/lib/credits/credits";
import { getUser } from "@/lib/db/users";
import { planCard } from "@/lib/credits/plans";
import type { PastOrder } from "@/components/auto-banner/agent/firstOffer";
import { hqUseStep } from "./hqUses";
import { SAID_MAX, TALK_MAX, talkKept } from "@/components/studio/made";

/**
 * 내 디자인 (서버 전용). 만든 디자인을 계정마다 남겨서 다음에 와서도 보고 고친다.
 *
 * designs/{id} = { uid, title, sizeId, style, mode, background, layers, thumb, createdAt, updatedAt }
 *   - layers 안의 사진은 data URL 대신 /api/designs/{id}/asset/{이름} 주소로 바꿔 저장한다.
 *   - 사진 파일은 Storage designs/{uid}/{id}/{이름} (브라우저에서 직접 못 읽음, 위 API 가 주인 확인 뒤 내려 준다).
 *   - thumb 은 목록용 작은 JPEG(data URL, 120KB 까지).
 * 보관: 요금제 표(lib/credits/plans.ts keep·keepLatest) — 무료 체험 7일 · 스타터 최근 50개 · 프로·울트라 무제한 (2026-11-18).
 */

const COL = "designs";
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_ASSET_BYTES = 8 * 1024 * 1024;

export const designBodySchema = z.object({
  title: z.string().max(60).default(""),
  sizeId: z.string().max(30),
  style: z.string().max(40).default(""),
  mode: z.string().max(20).default(""),
  background: z.string().max(40).default("#ffffff"),
  // 레이어 모양은 편집기(templates.ts)가 정한다. 여기서는 크기만 막고 그대로 저장한다
  layers: z.array(z.record(z.string(), z.unknown())).max(200),
  thumb: z.string().max(160_000).regex(/^data:image\/(?:jpeg|png|webp);base64,/).optional(),
  // 여러 장 디자인(인스타 카드뉴스): 장마다 바탕·레이어. 있으면 layers 는 첫 장과 같게 둔다
  pages: z.array(z.object({ background: z.string().max(40), layers: z.array(z.record(z.string(), z.unknown())).max(200) })).max(10).optional(),
  // 다시 그리기용 부가 정보 (카드뉴스 글·스타일 등). 크기만 막는다
  meta: z
    .record(z.string(), z.unknown())
    .refine((m) => JSON.stringify(m).length <= 60_000)
    .optional(),
  // 수정 화면 사본이면 원본 디자인과 시안 번호 (P-016 구조 2: 디자인 하나 = 목록 카드 하나). 처음 만들 때만 받는다
  parent: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/).optional(),
  slot: z.number().int().min(0).max(9).optional(),
  // 카드뉴스 · 블로그를 만들며 주고받은 말 (components/studio/made.ts, 손님은 TALK_FROM 부터 저장)
  talk: z
    .array(z.object({ who: z.enum(["me", "promo"]), text: z.string().max(SAID_MAX), pics: z.array(z.number().int().min(1).max(40)).max(40).optional() }))
    .max(TALK_MAX)
    .optional(),
});
export type DesignBody = z.infer<typeof designBodySchema>;

export type DesignSummary = { id: string; title: string; sizeId: string; mode: string; thumb: string | null; updatedAt: string };

/**
 * 원본 디자인을 지우면 그 수정 사본도 같이 지울지 (P-016 구조 5-3). 데이터를 지우는 일이라 대표 확인 전까지 끔 —
 * 끈 동안 원본이 지워진 사본은 목록에 따로 한 장으로 다시 보인다
 */
export const DELETE_COPIES_WITH_PARENT: boolean = false;
type DesignDoc = DesignBody & {
  uid: string;
  createdAt: string;
  updatedAt: string;
  /** 인쇄용 고화질을 받은 적 있음 (P-008) */ hqPaid?: boolean;
  /** 인쇄용 고화질을 받은 횟수 (처음 포함 3번마다 1회 사용, hqUses.ts) */ hqUses?: number;
  /** 수정 1번을 이미 받은 시안 칸 번호 (P-018 A2: 시안을 다시 그려도 같은 칸을 다시 나누는 건 무료). 디자인 저장(update)은 건드리지 않음 */ splitSlots?: number[];
};

function assetUrl(id: string, name: string) {
  return `/api/designs/${id}/asset/${name}`;
}
export function assetPath(uid: string, id: string, name: string) {
  return `designs/${uid}/${id}/${name}`;
}

/** 레이어 속 data URL 사진을 Storage 에 올리고 주소로 바꾼다 */
async function storeAssets(uid: string, id: string, layers: DesignBody["layers"]): Promise<DesignBody["layers"]> {
  return Promise.all(
    layers.map(async (l) => {
      const src = typeof l.src === "string" ? l.src : null;
      const m = src?.match(DATA_URL);
      if (!m) {
        // 남의 디자인 사진 주소를 끼워 넣지 못하게, 이 디자인 주소가 아닌 사진은 비운다
        if (src && !src.startsWith(`/api/designs/${id}/asset/`)) return { ...l, src: null };
        return l;
      }
      const buf = Buffer.from(m[2], "base64");
      if (buf.length > MAX_ASSET_BYTES) throw new HttpError(413, "invalid_request", "사진이 너무 커요.");
      const ext = m[1] === "image/png" ? "png" : m[1] === "image/webp" ? "webp" : "jpg";
      const name = `${randomBytes(8).toString("hex")}.${ext}`;
      await bucket.file(assetPath(uid, id, name)).save(buf, { contentType: m[1], resumable: false, metadata: { cacheControl: "private, max-age=31536000" } });
      return { ...l, src: assetUrl(id, name) };
    }),
  );
}

async function ownDoc(user: SessionUser, id: string): Promise<DesignDoc> {
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(id)) throw new HttpError(404, "not_found", "디자인을 찾을 수 없어요.");
  const snap = await db.collection(COL).doc(id).get();
  const d = snap.data() as DesignDoc | undefined;
  if (!d || d.uid !== user.uid) throw new HttpError(404, "not_found", "디자인을 찾을 수 없어요.");
  return d;
}

/** 여러 장이면 장마다 사진을 올리고, layers 는 첫 장으로 맞춘다 */
async function storeBody(uid: string, id: string, body: DesignBody): Promise<{ layers: DesignBody["layers"]; pages?: DesignBody["pages"] }> {
  if (!body.pages?.length) return { layers: await storeAssets(uid, id, body.layers) };
  const pages = await Promise.all(body.pages.map(async (p) => ({ background: p.background, layers: await storeAssets(uid, id, p.layers) })));
  return { layers: pages[0].layers, pages };
}

export async function createDesign(user: SessionUser, body: DesignBody, clientId?: string): Promise<{ id: string; updatedAt: string; layers: DesignBody["layers"]; pages?: DesignBody["pages"] }> {
  // 원본이 내 디자인일 때만 사본 표시를 남긴다 (남의 id 를 적으면 표시 없이 한 장으로)
  if (body.parent) {
    const own = await ownDoc(user, body.parent).then(() => true).catch(() => false);
    if (!own) body = { ...body, parent: undefined, slot: undefined };
  }
  body = withTalk(user, body);
  const ref = db.collection(COL).doc();
  const stored = await storeBody(user.uid, ref.id, body);
  const now = new Date().toISOString();
  await ref.set(stripUndefined({ ...body, ...stored, uid: user.uid, clientId, createdAt: now, updatedAt: now }));
  await trimForPlan(user);
  return { id: ref.id, updatedAt: now, ...stored };
}

export async function updateDesign(user: SessionUser, id: string, body: DesignBody): Promise<{ updatedAt: string; layers: DesignBody["layers"]; pages?: DesignBody["pages"] }> {
  const cur = await ownDoc(user, id);
  body = withTalk(user, body);
  const stored = await storeBody(user.uid, id, body);
  const now = new Date().toISOString();
  // 사본 표시는 처음 만들 때만 (고쳐 저장하며 바꾸지 않음)
  await db.collection(COL).doc(id).update(stripUndefined({ ...body, parent: undefined, slot: undefined, ...stored, updatedAt: now }));
  // 사본을 고치면 원본의 목록 그림도 고친 모습으로 (P-016 구조 2-2 안 A). 원본이 없으면 그냥 둔다
  if (cur.parent && body.thumb) await db.collection(COL).doc(cur.parent).update({ thumb: body.thumb, updatedAt: now }).catch(() => null);
  return { updatedAt: now, ...stored };
}

/** 대화는 개인정보처리방침에 적은 날부터 둔다 (그 전 손님 것은 버림) */
function withTalk(user: SessionUser, body: DesignBody): DesignBody {
  return body.talk && !talkKept(user.role, new Date()) ? { ...body, talk: undefined } : body;
}

/** Firestore 는 undefined 값을 받지 않는다 */
function stripUndefined<T extends Record<string, unknown>>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

export async function getDesign(user: SessionUser, id: string): Promise<DesignDoc & { id: string }> {
  return { ...(await ownDoc(user, id)), id };
}

export async function deleteDesign(user: SessionUser, id: string): Promise<void> {
  await ownDoc(user, id);
  await db.collection(COL).doc(id).delete();
  await bucket.deleteFiles({ prefix: `designs/${user.uid}/${id}/` }).catch(() => null);
  if (!DELETE_COPIES_WITH_PARENT) return;
  const copies = await db.collection(COL).where("uid", "==", user.uid).where("parent", "==", id).select().get();
  await Promise.all(
    copies.docs.map(async (c) => {
      await c.ref.delete();
      await bucket.deleteFiles({ prefix: `designs/${user.uid}/${c.id}/` }).catch(() => null);
    }),
  );
}

/** 내 디자인 목록 (최근 고친 순). 요금제 보관 기간이 지난 것은 지운다. 원본이 있는 수정 사본은 원본 카드 하나로 (P-016 구조 2) */
export async function listDesigns(user: SessionUser): Promise<DesignSummary[]> {
  await trimForPlan(user);
  const snap = await db.collection(COL).where("uid", "==", user.uid).select("title", "sizeId", "mode", "thumb", "updatedAt", "parent").limit(500).get();
  const rows = snap.docs.map((d) => {
    const v = d.data() as Partial<DesignDoc>;
    return { id: d.id, parent: v.parent, title: v.title ?? "", sizeId: v.sizeId ?? "", mode: v.mode ?? "", thumb: v.thumb ?? null, updatedAt: v.updatedAt ?? "" };
  });
  return visibleDesigns(rows)
    .map((r): DesignSummary => ({ id: r.id, title: r.title, sizeId: r.sizeId, mode: r.mode, thumb: r.thumb, updatedAt: r.updatedAt }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** 지난 홍보물의 업종 · 홍보 종류 · 첫 메뉴 이름 (먼저 제안, agent/firstOffer.ts). 그림 · 주문 글은 읽지 않는다 */
export async function pastOrders(uid: string): Promise<PastOrder[]> {
  const snap = await db.collection(COL).where("uid", "==", uid).select("createdAt", "meta.full.industry", "meta.full.situation", "meta.full.items").limit(500).get();
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return snap.docs.map((d) => {
    const m = (d.get("meta.full") ?? {}) as { industry?: unknown; situation?: unknown; items?: { name?: unknown }[] };
    return { industry: str(m.industry), situation: str(m.situation), menu: str(m.items?.[0]?.name), at: str(d.get("createdAt")) };
  });
}

/** 원본이 목록에 있는 사본은 숨긴다 (원본이 지워진 사본은 따로 한 장으로 보임) */
export function visibleDesigns<T extends { id: string; parent?: string }>(rows: T[]): T[] {
  const ids = new Set(rows.map((r) => r.id));
  return rows.filter((r) => !(r.parent && ids.has(r.parent)));
}

const DAY_MS = 24 * 60 * 60 * 1000;
const weekAgo = () => new Date(Date.now() - 7 * DAY_MS).toISOString();

/** 다시 들어오지 않는 손님의 디자인도 보관 기간이 지나면 지운다 (개인정보처리방침 4조 "무료 체험 7일") */
export async function trimAllMembers(): Promise<void> {
  const old = await db.collection(COL).where("createdAt", "<", weekAgo()).select("uid").get();
  const members = new Set(old.docs.map((d) => String(d.get("uid"))));
  let removed = 0;
  let noAccount = 0;
  for (const uid of members) {
    const user = await getUser(uid).catch(() => null);
    if (user) removed += await trimForPlan(user);
    else noAccount++;
  }
  console.info(`[designs] 지난 디자인 정리: 회원 ${members.size} · 지움 ${removed} · 계정 없음 ${noAccount}`);
}

/** 무료 체험 7일, 최근 n개만 남기는 요금제는 그만큼만 (관리자·무제한 요금제는 그대로). 지운 개수를 돌려준다 */
async function trimForPlan(user: SessionUser): Promise<number> {
  const status = await getCreditStatus(user).catch(() => null);
  if (!status || status.unlimited) return 0;
  const latest = planCard(status.plan).keepLatest;
  if (status.plan !== "free" && latest === null) return 0;
  const snap = await db.collection(COL).where("uid", "==", user.uid).select("createdAt", "updatedAt").limit(500).get();
  const docs = snap.docs.map((d) => ({ id: d.id, createdAt: String(d.get("createdAt") ?? ""), updatedAt: String(d.get("updatedAt") ?? "") }));
  const limit = weekAgo();
  const drop =
    status.plan === "free"
      ? docs.filter((d) => d.createdAt < limit)
      : docs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(latest ?? 0);
  // 사진부터 지운다: 사진을 못 지우면 기록이 남아 다음에 다시 지운다
  const results = await Promise.allSettled(
    drop.map(async (d) => {
      await bucket.deleteFiles({ prefix: `designs/${user.uid}/${d.id}/` });
      await db.collection(COL).doc(d.id).delete();
    }),
  );
  const failed = results.filter((x) => x.status === "rejected");
  if (failed.length) console.error("[designs] 지난 디자인을 지우지 못함", failed.length, String(failed[0].reason).slice(0, 200));
  return results.length - failed.length;
}

/**
 * 인쇄용 고화질: 이 디자인의 사진(name)을 2배로 키운 파일을 만들어 주소를 돌려준다.
 * 한 번 만든 것은 Storage 에 두고 다시 쓴다 (크레딧은 처음 한 번만). 크레딧·요금제 확인은 API 가 한다.
 * 투명한 사진(나누기의 누끼 층 WebP)은 .hq.png 로 투명을 지킨다 (P-004 2026-11-25: 늘 .hq.jpg 라 누끼가 네모 상자가 됐다. 예전 .hq.jpg 는 다시 쓰지 않음).
 */
export function hqName(name: string, alpha = false): string {
  return name.replace(/\.(jpg|png|webp)$/, alpha ? ".hq.png" : ".hq.jpg");
}
export async function hqExists(user: SessionUser, id: string, name: string, alpha = false): Promise<boolean> {
  const [ok] = await bucket.file(assetPath(user.uid, id, hqName(name, alpha))).exists();
  return ok;
}
export async function readAsset(user: SessionUser, id: string, name: string): Promise<{ buf: Buffer; type: string } | null> {
  const file = bucket.file(assetPath(user.uid, id, name));
  const [buf] = await file.download().catch(() => [null] as const);
  if (!buf) return null;
  return { buf, type: name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg" };
}
/**
 * 인쇄용 고화질 한 장 (P-008 2026-11-25 팀장 결정, 요금제팀 P-003 M12): 편집기가 지금 모습을 한 장으로 합쳐 보내면 그 한 장만 키운다.
 * 파일 이름 = 합친 그림 내용으로 정한 16자리 + .hq.jpg (같은 그림이면 다시 키우지 않음). 차감은 디자인 하나에 한 번(hqPaid 표시).
 */
export function mergedHqName(buf: Buffer): string {
  return `${createHash("sha256").update(buf).digest("hex").slice(0, 16)}.hq.jpg`;
}
export async function assetExists(user: SessionUser, id: string, name: string): Promise<boolean> {
  const [ok] = await bucket.file(assetPath(user.uid, id, name)).exists();
  return ok;
}
export async function saveMergedHq(user: SessionUser, id: string, name: string, buf: Buffer): Promise<string> {
  await bucket.file(assetPath(user.uid, id, name)).save(buf, { contentType: "image/jpeg", resumable: false, metadata: { cacheControl: "private, max-age=31536000" } });
  return `/api/designs/${id}/asset/${name}`;
}
/** 이 디자인으로 인쇄용 고화질을 받은 횟수 (예전 hqPaid 표시만 있으면 1번) */
export function hqUsesOf(d: Pick<DesignDoc, "hqUses" | "hqPaid">): number {
  return typeof d.hqUses === "number" ? d.hqUses : d.hqPaid ? 1 : 0;
}
/**
 * 인쇄용 고화질 한 번을 센다 — 거래로 hqUses 를 하나 올리고, 이번이 뺄 차례인지(처음 포함 3번마다 1번, hqUses.ts) 돌려준다.
 * 두 요청이 거의 동시에 와도 차례가 겹치지 않는다 (P-008 P4, 요금제팀 13-2). 디자인 저장(update)은 이 값을 건드리지 않는다.
 */
export async function claimHqUse(user: SessionUser, id: string): Promise<{ charge: boolean; uses: number; freeLeft: number }> {
  const ref = db.collection(COL).doc(id);
  return db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as DesignDoc | undefined;
    if (!d || d.uid !== user.uid) throw new HttpError(404, "not_found", "디자인을 찾을 수 없어요.");
    const step = hqUseStep(hqUsesOf(d));
    tx.update(ref, { hqUses: step.uses, hqPaid: true });
    return step;
  });
}
/** 센 뒤 키우기가 실패하면 하나 되돌린다 (돌려준 차감과 함께) */
export async function releaseHqUse(user: SessionUser, id: string): Promise<void> {
  const ref = db.collection(COL).doc(id);
  await db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as DesignDoc | undefined;
    if (!d || d.uid !== user.uid) return;
    const uses = Math.max(0, hqUsesOf(d) - 1);
    tx.update(ref, { hqUses: uses, hqPaid: uses > 0 });
  });
}

/** 이 디자인에서 수정 1번을 이미 받은 시안 칸 */
export function splitSlotsOf(d: Pick<DesignDoc, "splitSlots">): number[] {
  return Array.isArray(d.splitSlots) ? d.splitSlots.filter((n) => Number.isInteger(n) && n >= 0) : [];
}

/**
 * 시안 칸 하나를 나눌 차례를 센다 (P-018 A2): 처음이면 장부에 적고 true(1회 사용), 이미 받은 칸이면 false(무료).
 * 거래로 세서 두 요청이 거의 동시에 와도 두 번 빼지 않는다.
 */
export async function claimSplitSlot(user: SessionUser, id: string, slot: number): Promise<boolean> {
  const ref = db.collection(COL).doc(id);
  return db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as DesignDoc | undefined;
    if (!d || d.uid !== user.uid) throw new HttpError(404, "not_found", "디자인을 찾을 수 없어요.");
    const slots = splitSlotsOf(d);
    if (slots.includes(slot)) return false;
    tx.update(ref, { splitSlots: [...slots, slot].sort((a, b) => a - b) });
    return true;
  });
}

/** 센 뒤 나누기가 실패하면 그 칸을 장부에서 뺀다 (돌려준 차감과 함께) */
export async function releaseSplitSlot(user: SessionUser, id: string, slot: number): Promise<void> {
  const ref = db.collection(COL).doc(id);
  await db.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as DesignDoc | undefined;
    if (!d || d.uid !== user.uid) return;
    tx.update(ref, { splitSlots: splitSlotsOf(d).filter((n) => n !== slot) });
  });
}

/**
 * 저장된 시안 칸 그림 (P-018 A2): 수정 화면 나누기는 화면이 보낸 그림이 아니라 그 디자인에 저장된 시안 그림을 쓴다
 * (무료로 다시 나누는 칸에 다른 그림을 끼워 넣지 못하게 · 휴대폰에서 큰 그림을 올리지 않게). 없으면 null
 */
export async function slotImage(user: SessionUser, id: string, slot: number): Promise<{ buf: Buffer; type: string } | null> {
  const d = await ownDoc(user, id);
  const page = d.pages?.[slot] ?? (slot === 0 && !d.pages?.length ? { layers: d.layers } : null);
  const src = (page?.layers[0] as { src?: unknown } | undefined)?.src;
  const prefix = `/api/designs/${id}/asset/`;
  if (typeof src !== "string" || !src.startsWith(prefix)) return null;
  const name = src.slice(prefix.length);
  if (!/^[a-f0-9]{16}\.(jpg|png|webp)$/.test(name)) return null;
  return readAsset(user, id, name);
}

/** 이 디자인의 시안 칸 그림 주소들 (고친 그림이 있으면 그것). 관리 가게에 시안을 보낼 때 고르는 데 씀 */
export async function slotPictures(user: SessionUser, id: string): Promise<Array<{ slot: number; src: string }>> {
  const d = await ownDoc(user, id);
  const pages = d.pages?.length ? d.pages : [{ layers: d.layers }];
  const edited = (d.meta as { full?: { edited?: unknown } } | undefined)?.full?.edited;
  const prefix = `/api/designs/${id}/asset/`;
  return pages.flatMap((p, slot) => {
    const e = Array.isArray(edited) && typeof edited[slot] === "string" ? (edited[slot] as string) : "";
    const src = e.startsWith(prefix) ? e : (p.layers[0] as { src?: unknown } | undefined)?.src;
    return typeof src === "string" && src.startsWith(prefix) ? [{ slot, src }] : [];
  });
}

/** 시안 칸 그림 한 장 (고친 그림이 있으면 그것) */
export async function slotPicture(user: SessionUser, id: string, slot: number): Promise<{ buf: Buffer; type: string } | null> {
  const hit = (await slotPictures(user, id)).find((p) => p.slot === slot);
  const name = hit?.src.slice(`/api/designs/${id}/asset/`.length) ?? "";
  if (!/^[a-f0-9]{16}\.(jpg|png|webp)$/.test(name)) return null;
  return readAsset(user, id, name);
}

/** 그 시안 칸을 그린 디자인 (meta.full.looks, P-024 합치기 바탕 확인). 주인이 아니면 ownDoc 이 404, 기록이 없으면 null */
export async function slotLook(user: SessionUser, id: string, slot: number): Promise<string | null> {
  const d = await ownDoc(user, id);
  const looks = (d.meta as { full?: { looks?: unknown } } | undefined)?.full?.looks;
  return Array.isArray(looks) && typeof looks[slot] === "string" ? looks[slot] : null;
}

/**
 * 고친 시안 그림 (P-016 구조 4 · 2-2 안 A, 2026-11-28 대표 승인 "원본 시안 칸을 고친 모습으로"): 수정 화면 [완료] 때 그 사본을 한 장으로 합친 그림을
 * 원본 디자인의 저장소에 두고 meta.full.edited[칸] 에 주소를 적는다. 처음 그림(pages[칸])은 그대로 두어 "처음 그림으로" 되돌릴 수 있다.
 * buf 가 null 이면 그 칸을 처음 그림으로 (주소만 지움).
 */
export async function setSlotEdited(user: SessionUser, id: string, slot: number, buf: Buffer | null): Promise<string | null> {
  const d = await ownDoc(user, id);
  if (d.mode !== "full") throw new HttpError(400, "invalid_request", "새 홍보물에서만 쓸 수 있어요.");
  if (!(d.pages?.[slot] ?? (slot === 0 ? d.layers : null))) throw new HttpError(404, "not_found", "이 시안을 찾을 수 없어요.");
  let url: string | null = null;
  if (buf) {
    if (buf.length > MAX_ASSET_BYTES) throw new HttpError(413, "invalid_request", "그림이 너무 커요.");
    const name = `${createHash("sha256").update(buf).digest("hex").slice(0, 16)}.jpg`;
    await bucket.file(assetPath(user.uid, id, name)).save(buf, { contentType: "image/jpeg", resumable: false, metadata: { cacheControl: "private, max-age=31536000" } });
    url = assetUrl(id, name);
  }
  const ref = db.collection(COL).doc(id);
  await db.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).get("meta.full.edited");
    const edited: (string | null)[] = Array.isArray(cur) ? cur.map((e) => (typeof e === "string" ? e : null)) : [];
    while (edited.length <= slot) edited.push(null);
    edited[slot] = url;
    tx.update(ref, { "meta.full.edited": edited, updatedAt: new Date().toISOString() });
  });
  return url;
}

/**
 * 시안 칸의 다른 크기 결과 (2026-11-28 팀장: 수정 화면 "이 크기로 다시 그리기"로 돈 내고 받은 1:1 등이 숨은 사본에만 있어 다시 찾을 길이 없었다).
 * 원본 디자인 저장소에 두고 meta.full.sizes[칸][비율] = 주소. 같은 칸 · 같은 비율이면 새 그림으로 바꾼다 (디자인 하나 안에 크기별 결과가 모임)
 */
export async function setSlotSize(user: SessionUser, id: string, slot: number, aspect: string, buf: Buffer): Promise<string> {
  const d = await ownDoc(user, id);
  if (d.mode !== "full") throw new HttpError(400, "invalid_request", "새 홍보물에서만 쓸 수 있어요.");
  if (!/^\d{1,2}:\d{1,2}$/.test(aspect)) throw new HttpError(400, "invalid_request", "크기를 알 수 없어요.");
  if (buf.length > MAX_ASSET_BYTES) throw new HttpError(413, "invalid_request", "그림이 너무 커요.");
  const name = `${createHash("sha256").update(buf).digest("hex").slice(0, 16)}.jpg`;
  await bucket.file(assetPath(user.uid, id, name)).save(buf, { contentType: "image/jpeg", resumable: false, metadata: { cacheControl: "private, max-age=31536000" } });
  const url = assetUrl(id, name);
  const ref = db.collection(COL).doc(id);
  await db.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).get("meta.full.sizes");
    const sizes: (Record<string, string> | null)[] = Array.isArray(cur) ? cur.map((e) => (e && typeof e === "object" ? { ...(e as Record<string, string>) } : null)) : [];
    while (sizes.length <= slot) sizes.push(null);
    sizes[slot] = { ...(sizes[slot] ?? {}), [aspect]: url };
    tx.update(ref, { "meta.full.sizes": sizes, updatedAt: new Date().toISOString() });
  });
  return url;
}

export async function saveHq(user: SessionUser, id: string, name: string, buf: Buffer, alpha = false): Promise<string> {
  const hq = hqName(name, alpha);
  await bucket.file(assetPath(user.uid, id, hq)).save(buf, { contentType: alpha ? "image/png" : "image/jpeg", resumable: false, metadata: { cacheControl: "private, max-age=31536000" } });
  return `/api/designs/${id}/asset/${hq}`;
}
