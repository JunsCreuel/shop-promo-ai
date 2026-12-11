import "server-only";
import { db } from "@/lib/firebase/admin";
import { planCopyLinks, type CopyPlan, type EditorRow, type FullRow } from "./copyLinks";

/** 정리 계획을 세우려고 원본(mode full)과 사본(mode editor)을 읽는다 — 필요한 칸만 */
export async function scanCopyLinks(): Promise<CopyPlan> {
  const [fulls, editors] = await Promise.all([
    db.collection("designs").where("mode", "==", "full").select("uid", "meta.full.edits").get(),
    db
      .collection("designs")
      .where("mode", "==", "editor")
      .select("uid", "parent", "title", "meta.source")
      .get(),
  ]);
  const fullRows: FullRow[] = fulls.docs.map((d) => ({
    id: d.id,
    uid: String(d.get("uid") ?? ""),
    edits: d.get("meta.full.edits"),
  }));
  const editorRows: EditorRow[] = editors.docs.map((d) => ({
    id: d.id,
    uid: String(d.get("uid") ?? ""),
    parent: d.get("parent"),
    title: d.get("title"),
    source: d.get("meta.source"),
  }));
  return planCopyLinks(fullRows, editorRows);
}

/** 정리를 돌린 기록 (회원 관리 planLogs 처럼 누가 · 언제 · 몇 건). designCopyLogs/{자동 id} */
export type CopyLinkRun = { by: string; at: string; linked: number; toLink: number };
export async function recordCopyLinkRun(run: CopyLinkRun): Promise<void> {
  await db.collection("designCopyLogs").add(run);
}
export async function listCopyLinkRuns(limit = 10): Promise<CopyLinkRun[]> {
  const snap = await db.collection("designCopyLogs").orderBy("at", "desc").limit(limit).get();
  return snap.docs.map((d) => ({
    by: String(d.get("by") ?? ""),
    at: String(d.get("at") ?? ""),
    linked: Number(d.get("linked") ?? 0),
    toLink: Number(d.get("toLink") ?? 0),
  }));
}

/** 계획대로 사본에 parent·slot 을 써 넣는다 (다른 칸은 건드리지 않음). 이미 이어 붙은 사본은 계획에 없어 다시 돌려도 같다 */
export async function applyCopyLinks(plan: CopyPlan): Promise<number> {
  let done = 0;
  for (let i = 0; i < plan.links.length; i += 400) {
    const batch = db.batch();
    for (const l of plan.links.slice(i, i + 400))
      batch.update(db.collection("designs").doc(l.copy), { parent: l.parent, slot: l.slot });
    await batch.commit();
    done += Math.min(400, plan.links.length - i);
  }
  return done;
}
