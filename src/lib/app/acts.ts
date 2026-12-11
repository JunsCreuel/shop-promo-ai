/** 사장님 한 말에서 알아들은 일 → 실제 처리 (시안 번호 → 시안, 담당자 할 일 줄) */
export const ACT_KINDS = ["request", "approve", "revise", "question", "other"] as const;
export type ActKind = (typeof ACT_KINDS)[number];
/** proof = 시안 번호 ("시안1"), 없으면 빈 글 */
export type OwnerAct = { kind: ActKind; proof: string; detail: string };
export type PendingRef = { label: string; id: string; title: string };
export type ResolvedAct = { kind: ActKind; detail: string; proof?: PendingRef };

const norm = (s: string) => s.replace(/\s+/g, "");

/**
 * 시안 번호를 실제 시안으로. 번호가 없거나 틀리면: 사장님이 시안 카드에서 말했으면 그 시안, 확인 대기가 하나뿐이면 그 시안.
 * 어느 시안인지 모르는 좋아요 · 고쳐 주세요는 처리하지 않고 질문으로 둔다 (PROMO 답이 어느 시안인지 묻는다).
 */
export function resolveActs(
  acts: readonly OwnerAct[],
  pending: readonly PendingRef[],
  about = "",
): ResolvedAct[] {
  const seen = new Set<string>();
  return acts.flatMap((a): ResolvedAct[] => {
    if (a.kind !== "approve" && a.kind !== "revise") return [{ kind: a.kind, detail: a.detail }];
    const proof =
      pending.find((p) => norm(p.label) === norm(a.proof)) ??
      pending.find((p) => p.id === about) ??
      (pending.length === 1 ? pending[0] : undefined);
    if (!proof) return [{ kind: "question", detail: a.detail }];
    const key = `${a.kind}:${proof.id}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ kind: a.kind, detail: a.detail, proof }];
  });
}

/** 담당자가 볼 할 일 줄 */
export function workLines(acts: readonly ResolvedAct[]): string[] {
  return acts.flatMap((a) => {
    if (a.kind === "request") return [`제작: ${a.detail || "홍보물 제작 부탁"}`];
    if (a.kind === "revise" && a.proof)
      return [`수정 (${a.proof.title}): ${a.detail || "고칠 점 확인"}`];
    if (a.kind === "approve" && a.proof) return [`확정: ${a.proof.title}`];
    return [];
  });
}
