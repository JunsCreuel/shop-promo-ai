import type { AgentStore, PendingAction, RunLog, Turn } from "./types";

/** 메모리에만 두는 저장소 (시험용 · Firestore 없이 흐름을 볼 때). 서버를 다시 켜면 사라진다 */
export function memoryStore(): AgentStore & { runs: Map<string, RunLog[]>; actions: Map<string, PendingAction[]> } {
  const turns = new Map<string, Turn[]>();
  const memos = new Map<string, string[]>();
  const sums = new Map<string, { text: string; upTo: string }>();
  const actions = new Map<string, PendingAction[]>();
  const runs = new Map<string, RunLog[]>();
  let n = 0;
  const list = <T>(m: Map<string, T[]>, k: string) => {
    if (!m.has(k)) m.set(k, []);
    return m.get(k)!;
  };
  return {
    runs,
    actions,
    async recentTurns(id, limit) {
      return list(turns, id).slice(-limit);
    },
    async addTurn(id, t) {
      list(turns, id).push(t);
    },
    async turnsAfter(id, at, limit) {
      return list(turns, id)
        .filter((t) => t.at > at)
        .slice(0, limit);
    },
    async summary(id) {
      return sums.get(id) ?? { text: "", upTo: "" };
    },
    async setSummary(id, v) {
      sums.set(id, { ...v });
    },
    async memo(id) {
      return memos.get(id) ?? [];
    },
    async setMemo(id, notes) {
      memos.set(id, [...notes]);
    },
    async addAction(id, a) {
      const row: PendingAction = { ...a, id: `act${++n}`, status: "pending", at: new Date().toISOString(), decidedAt: "", result: "" };
      list(actions, id).push(row);
      return row;
    },
    async takeAction(id, actionId, ok) {
      const a = list(actions, id).find((x) => x.id === actionId);
      if (!a || a.status !== "pending") return null;
      a.status = ok ? "done" : "no";
      a.decidedAt = new Date().toISOString();
      return { ...a };
    },
    async finishAction(id, actionId, status, result) {
      const a = list(actions, id).find((x) => x.id === actionId);
      if (a) Object.assign(a, { status, result });
    },
    async addRun(id, log) {
      list(runs, id).push(log);
    },
  };
}
