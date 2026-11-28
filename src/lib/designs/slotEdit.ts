import "server-only";
import { db } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";
import { chargeCredits, refundCredits, type Charge } from "@/lib/credits/credits";
import { splitFullRes } from "@/lib/auto/fullResSplit";
import { editPayload } from "@/components/auto-banner/splitEdit";
import { claimSplitSlot, createDesign, designBodySchema, getDesign, releaseSplitSlot, slotImage } from "./designs";

/** 시안 비율 ("3:4") → 가로/세로. 모르면 null */
function aspectRatio(a: unknown): number | null {
  const m = typeof a === "string" ? /^(\d{1,2}):(\d{1,2})$/.exec(a) : null;
  return m ? Number(m[1]) / Number(m[2]) : null;
}

/**
 * 사본이 아직 그 시안 칸 모습인지 (P-018 2026-11-28 팀장 점검): 수정 화면 "이 크기로 다시 그리기"로 판을 1:1 등으로 새로 그린 사본은
 * 조각 없이 다른 비율 판 한 장이라, 무엇을 고칠까요?에서 3:4 시안을 고치러 들어오면 "처음 크기 · 정사각 1:1"로 열렸다.
 * 판 비율이 시안 비율과 다르면 그 칸 처음 그림으로 새로 나눈다. 판이 없거나 비율을 모르면 그대로 쓴다
 */
export function copyMatchesSlot(layers: unknown, slotAspect: unknown): boolean {
  const want = aspectRatio(slotAspect);
  const plate = Array.isArray(layers) ? (layers as { id?: unknown; width?: unknown; height?: unknown }[]).find((l) => l?.id === "plate") : undefined;
  const w = Number(plate?.width), h = Number(plate?.height);
  if (!want || !(w > 0) || !(h > 0)) return true;
  return Math.abs(Math.log(w / h / want)) < 0.02;
}

/**
 * 시안 칸 하나의 수정 화면 열기 (P-016 구조 4, 2026-11-28 대표 승인): 수정 모드 "무엇을 고칠까요?"와 디자인 화면 "수정하기"가 같이 쓴다.
 * - 이미 나눈 칸(원본 meta.full.edits[칸] 의 사본이 살아 있음) → 그 사본을 그대로 (나누지 않음, 무료)
 * - 아니면 저장된 시안 그림을 나눠 사본 한 장(parent·slot)을 만들고 원본 edits[칸] 에 적는다.
 *   수정 1번은 시안 칸마다 한 번 (designs.splitSlots, P-018 A2). 실패하면 돌려준다.
 * 두 번 불러도 같은 칸이면 같은 사본으로 모인다 (다시 그린 칸은 화면이 edits[칸] 을 비워 새로 나눈다).
 */
export async function openSlotEdit(user: SessionUser, id: string, slot: number): Promise<{ copyId: string; charge: Charge | null; split: boolean }> {
  const d = await getDesign(user, id);
  if (d.mode !== "full") throw new HttpError(400, "invalid_request", "이 디자인은 수정 화면에서 바로 고쳐요.");
  const full = (d.meta as { full?: { edits?: unknown; shopName?: unknown; aspect?: unknown } } | undefined)?.full;
  const edits = Array.isArray(full?.edits) ? [...(full.edits as unknown[])] : [];
  const known = edits[slot];
  // 이미 나눈 칸: 사본이 아직 그 칸 모습이면 그대로, 다른 비율로 다시 그린 사본이면 처음 그림으로 새로 (이미 받은 칸이라 무료)
  let stale = false;
  if (typeof known === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(known)) {
    const snap = await db.collection("designs").doc(known).get();
    if (snap.exists && snap.get("uid") === user.uid) {
      if (copyMatchesSlot(snap.get("layers"), full?.aspect)) return { copyId: known, charge: null, split: false };
      stale = true;
    }
  }
  const saved = await slotImage(user, id, slot);
  if (!saved) throw new HttpError(404, "not_found", "이 시안 그림을 찾지 못했어요.");
  let charge: Charge | null = null;
  // 칸마다 한 번 (splitSlots). 예전 사본이 있던 칸은 장부가 생기기 전에 받은 칸이어도 다시 받지 않는다
  const pay = (await claimSplitSlot(user, id, slot)) && !stale;
  try {
    if (pay) charge = await chargeCredits(user, "split");
    const t0 = Date.now();
    const out = await splitFullRes({ image: `data:${saved.type};base64,${saved.buf.toString("base64")}` });
    const body = designBodySchema.parse(editPayload(out, typeof full?.shopName === "string" ? full.shopName : "", { designId: id, slot }));
    const copy = await createDesign(user, body);
    await linkEdit(id, slot, copy.id);
    // 수정 화면 준비 시간 (P-018 C15): 나누기(모델 호출 사슬) · 저장 — 운영 로그에서 어디가 긴지 본다
    console.info("[designs/edit] 준비 ms", { split: out.ms, save: Date.now() - t0 - out.ms, layers: out.layers.length, misses: out.misses.length });
    return { copyId: copy.id, charge, split: true };
  } catch (err) {
    if (charge) await refundCredits(user, charge);
    if (pay) await releaseSplitSlot(user, id, slot).catch(() => null);
    throw err;
  }
}

/** 원본 meta.full.edits[칸] = 사본 id (거래로, 다른 칸 값은 그대로) */
async function linkEdit(id: string, slot: number, copyId: string): Promise<void> {
  const ref = db.collection("designs").doc(id);
  await db.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).get("meta.full.edits");
    const edits: (string | null)[] = Array.isArray(cur) ? cur.map((e) => (typeof e === "string" ? e : null)) : [];
    while (edits.length <= slot) edits.push(null);
    edits[slot] = copyId;
    tx.update(ref, { "meta.full.edits": edits });
  });
}
