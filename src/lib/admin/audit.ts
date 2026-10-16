import "server-only";
import { z } from "zod";
import { db } from "@/lib/firebase/admin";
import { nowIso } from "@/lib/utils/time";
import { omitKeys, parseWith } from "@/lib/db/parse";

/**
 * adminAudit/{id} 저장소 — 매니저가 관리자 API 로 바꾼 것의 기록.
 *
 * 남기는 것: 누가(managerUid), 어느 가게(shopId), 무엇을(action), 대상 id(targetId: 방문 id·연월 등), 언제(at).
 * 남기지 않는 것: 요청 본문, 메모 내용, 결제 정보, 토큰 같은 값 (기록이 새어도 피해가 없게).
 *
 * 다른 모듈(예: F 의 수동 활성화)도 매니저가 한 일을 남길 때 recordAdminAudit 을 쓴다.
 */

export const ADMIN_AUDIT_COLLECTION = "adminAudit";

export const ADMIN_AUDIT_ACTIONS = [
  "memo.update",
  "visit.create",
  "visit.update",
  "visit.delete",
  "monthly.notes",
  "monthly.plan.adopt",
  "monthly.plan.save",
  "monthly.plan.confirm",
  "monthly.report.adopt",
  "monthly.report.save",
  "monthly.report.confirm",
  "monthly.report.sent",
  "subscription.manualActivate",
] as const;
export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export const adminAuditSchema = z.object({
  id: z.string().min(1),
  managerUid: z.string().min(1),
  shopId: z.string().min(1),
  action: z.enum(ADMIN_AUDIT_ACTIONS),
  /** 방문 기록 id, "2026-11" 같은 대상 (없으면 "") — 내용은 넣지 않는다 */
  targetId: z.string().max(128).default(""),
  at: z.string().min(1),
});
export type AdminAudit = z.infer<typeof adminAuditSchema>;

const auditCol = () => db.collection(ADMIN_AUDIT_COLLECTION);

export async function recordAdminAudit(input: {
  managerUid: string;
  shopId: string;
  action: AdminAuditAction;
  targetId?: string;
}): Promise<void> {
  const ref = auditCol().doc();
  const entry = parseWith(adminAuditSchema, { ...input, id: ref.id, at: nowIso() }, `${ADMIN_AUDIT_COLLECTION}/${ref.id}`);
  await ref.set(omitKeys(entry, ["id"]));
}

/**
 * 기록을 남긴다. 실패해도 이미 끝난 저장을 실패로 돌리지 않고, 서버 기록에만 남긴다 (내용 없이).
 * (같은 저장을 두 번 하게 만들지 않으려고)
 */
export async function recordAdminAuditSafe(input: Parameters<typeof recordAdminAudit>[0]): Promise<void> {
  try {
    await recordAdminAudit(input);
  } catch (err) {
    console.error(`[admin-audit] 기록 실패 action=${input.action} shop=${input.shopId}`, (err as Error).message);
  }
}

/** 그 가게의 최근 기록 (최근 것부터). 색인: adminAudit (shopId ASC, at DESC) */
export async function listAdminAuditByShop(shopId: string, options: { limit?: number } = {}): Promise<AdminAudit[]> {
  const snap = await auditCol()
    .where("shopId", "==", shopId)
    .orderBy("at", "desc")
    .limit(options.limit ?? 20)
    .get();
  return snap.docs.map((d) => parseWith(adminAuditSchema, { ...d.data(), id: d.id }, `${ADMIN_AUDIT_COLLECTION}/${d.id}`));
}
