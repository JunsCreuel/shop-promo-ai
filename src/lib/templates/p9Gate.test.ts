import { describe, expect, it } from "vitest";
import type { P9Issue } from "@/lib/ai/types";
import { p9IssueKey } from "@/lib/db/contentKeys";
import type { Generation } from "@/lib/types";
import { candidatesFromGeneration } from "./generationOutputs";
import { evaluateP9Gate, type P9GateInput } from "./p9Gate";
import type { PublicCopyItem } from "./publicCopy";

const items: PublicCopyItem[] = [
  { path: "hero.headline", text: "망원동 골목의 조용한 쉼", source: "ai", updatedAt: "2026-10-16T01:00:00.000Z" },
  { path: "faq1.answer", text: "아니요, 원하시는 관리만 받으셔도 돼요.", source: "owner", updatedAt: "2026-10-16T01:00:00.000Z" },
];

const blockIssue: P9Issue = {
  path: "faq1.answer",
  issueType: "unsupportedFact",
  severity: "block",
  quote: "원하시는 관리만",
  reason: "근거가 없어요",
  suggestion: "편하게 상담받으세요.",
};
const warnIssue: P9Issue = { path: "hero.headline", issueType: "toneMismatch", severity: "warn", quote: "조용한 쉼", reason: "말투", suggestion: "" };

function p9(overrides: Partial<Generation> = {}, issues: P9Issue[] = [], copyPaths = items.map((i) => i.path)): Generation {
  return {
    id: "g9",
    promptId: "P9",
    promptVersion: "P0.v1+P9.v1",
    schemaVersion: "1",
    params: { surface: "landing", copyPaths },
    output: { verdict: issues.some((i) => i.severity === "block") ? "block" : issues.length ? "warn" : "pass", issues },
    sourceHash: "",
    triggeredBy: "system",
    triggeredByUid: "",
    warnings: [],
    aiUsageIds: [],
    createdAt: "2026-10-16T02:00:00.000Z",
    ...overrides,
  };
}

const base = (generation: Generation | null, extra: Partial<P9GateInput> = {}): P9GateInput => ({
  generation,
  items,
  plan: "lite",
  actorRole: "owner",
  previouslyConfirmed: [],
  newlyConfirmed: [],
  now: new Date("2026-10-16T03:00:00.000Z"),
  ...extra,
});

describe("공개 전 검사 확인 (evaluateP9Gate)", () => {
  it("문제가 없으면 pass 로 공개", () => {
    expect(evaluateP9Gate(base(p9()))).toMatchObject({ ok: true, status: "pass", generationId: "g9", checkedAt: "2026-10-16T02:00:00.000Z" });
  });

  it("검사 기록이 없거나 P9 가 아니거나 다른 surface 면 막는다", () => {
    expect(evaluateP9Gate(base(null))).toMatchObject({ ok: false, reason: "missing" });
    expect(evaluateP9Gate(base(p9({ promptId: "P1" })))).toMatchObject({ ok: false, reason: "missing" });
    expect(evaluateP9Gate(base(p9({ params: { surface: "banner", copyPaths: ["hero.headline", "faq1.answer"] } })))).toMatchObject({
      ok: false,
      reason: "missing",
    });
  });

  it("검사 뒤에 고친 칸이 있거나 검사 범위에 없는 칸이 있으면 다시 검사", () => {
    const changed = items.map((i) => (i.path === "faq1.answer" ? { ...i, updatedAt: "2026-10-16T02:30:00.000Z" } : i));
    expect(evaluateP9Gate(base(p9(), { items: changed }))).toMatchObject({ ok: false, reason: "stale" });
    expect(evaluateP9Gate(base(p9({}, [], ["hero.headline"])))).toMatchObject({ ok: false, reason: "stale" });
  });

  it("하루가 지난 검사는 다시", () => {
    expect(evaluateP9Gate(base(p9(), { now: new Date("2026-10-17T03:00:00.000Z") }))).toMatchObject({ ok: false, reason: "stale" });
  });

  it("block 이슈는 '사실이에요' 확인 전에는 막고, 확인하면 기록하고 공개", () => {
    const gen = p9({}, [blockIssue, warnIssue]);
    const blocked = evaluateP9Gate(base(gen));
    expect(blocked).toMatchObject({ ok: false, reason: "blocked" });
    if (!blocked.ok) expect(blocked.unresolved).toEqual([blockIssue]);

    const key = p9IssueKey(blockIssue.path, blockIssue.quote);
    const ok = evaluateP9Gate(base(gen, { newlyConfirmed: [key, "not-an-issue::x"] }));
    expect(ok).toMatchObject({ ok: true, status: "block", confirmedIssueKeys: [key] });
  });

  it("전에 확인한 키도 인정한다", () => {
    const key = p9IssueKey(blockIssue.path, blockIssue.quote);
    expect(evaluateP9Gate(base(p9({}, [blockIssue]), { previouslyConfirmed: [key] }))).toMatchObject({ ok: true });
  });

  it("지금 문구에 없는 quote·숨겨진 칸의 이슈는 무시한다 (검사기가 지어낸 문제)", () => {
    const fake: P9Issue = { ...blockIssue, quote: "없는 문구" };
    const hidden: P9Issue = { ...blockIssue, path: "faq4.answer" };
    expect(evaluateP9Gate(base(p9({}, [fake, hidden])))).toMatchObject({ ok: true, status: "pass", issues: [] });
  });

  it("검사 호출이 실패하면 라이트·스탠다드는 공개, 프리미엄 원장님은 매니저 검토가 필요", () => {
    const failed = p9({ p9Status: "failed", output: null });
    expect(evaluateP9Gate(base(failed))).toMatchObject({ ok: true, status: "failed" });
    expect(evaluateP9Gate(base(failed, { plan: "premium" }))).toMatchObject({ ok: false, reason: "needs_manager" });
    expect(evaluateP9Gate(base(failed, { plan: "premium", actorRole: "manager" }))).toMatchObject({ ok: true, status: "failed" });
  });
});

describe("생성 기록에서 고를 수 있는 후보", () => {
  it("P1 은 그 칸의 후보, P2 는 그 칸일 때만, P9 는 제안 문구 (삭제 제외)", () => {
    const p1 = p9({ promptId: "P1", params: {}, output: { slots: [{ slotId: "hero.headline", candidates: ["a", "b"] }], missingInfo: [] } });
    expect(candidatesFromGeneration(p1, "hero.headline")).toEqual(["a", "b"]);
    expect(candidatesFromGeneration(p1, "hero.subcopy")).toEqual([]);

    const p2 = p9({ promptId: "P2", params: { surface: "landing", slot: { slotId: "faq1.answer" } }, output: { candidates: ["x"], notApplied: "", missingInfo: [] } });
    expect(candidatesFromGeneration(p2, "faq1.answer")).toEqual(["x"]);
    expect(candidatesFromGeneration(p2, "hero.headline")).toEqual([]);

    const bannerP2 = p9({ promptId: "P2", params: { surface: "banner", slot: { slotId: "faq1.answer" } }, output: { candidates: ["x"], notApplied: "", missingInfo: [] } });
    expect(candidatesFromGeneration(bannerP2, "faq1.answer")).toEqual([]);

    const check = p9({}, [blockIssue, { ...warnIssue, suggestion: "삭제" }]);
    expect(candidatesFromGeneration(check, "faq1.answer")).toEqual(["편하게 상담받으세요."]);
    expect(candidatesFromGeneration(check, "hero.headline")).toEqual([]);
  });

  it("모양이 틀린 기록은 쓰지 않는다", () => {
    const broken = p9({ promptId: "P1", output: { slots: "nope" } });
    expect(candidatesFromGeneration(broken, "hero.headline")).toEqual([]);
  });
});
