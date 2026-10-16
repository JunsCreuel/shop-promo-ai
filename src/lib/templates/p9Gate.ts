/**
 * 공개하기 전에 "공개 전 검사(P9)"를 제대로 거쳤는지 서버에서 판단한다 (순수 함수).
 * 기준: engine-prompts.md "P9. 품질 검사" 의 서버 규칙
 *
 * 공개 API 는 화면이 보낸 "검사 결과"를 믿지 않고, 저장된 P9 생성 기록을 직접 읽어서 본다.
 * 1. 이 가게의 P9 기록이고 surface 가 landing 인지
 * 2. 지금 공개될 문구가 모두 검사 범위(copyPaths)에 들어 있고, 검사 뒤에 바뀐 칸이 없는지
 * 3. block 이슈가 남아 있으면 원장님이 "사실이에요"로 확인한 것만 통과
 * 4. 검사 호출이 실패(p9Status "failed")했으면 라이트·스탠다드는 코드 검사만으로 공개 허용,
 *    프리미엄은 매니저 검토(매니저가 공개)가 있어야 공개
 */
import type { P9Issue } from "@/lib/ai/types";
import { p9IssueKey } from "@/lib/db/contentKeys";
import type { Generation, P9Status, PlanId, UserRole } from "@/lib/types";
import { readP9 } from "./generationOutputs";
import type { PublicCopyItem } from "./publicCopy";

/** 검사 결과를 믿고 쓰는 시간 (이보다 오래되면 다시 검사) */
export const P9_CHECK_VALID_MS = 24 * 60 * 60 * 1000;

export type P9GateFailure =
  | "missing" // 검사 기록이 없거나 읽을 수 없음
  | "stale" // 검사 뒤에 문구가 바뀜, 범위가 다름, 너무 오래됨
  | "blocked" // 확인하지 않은 block 이슈가 남음
  | "needs_manager"; // 프리미엄: 검사 실패 → 매니저 검토 필요

export type P9GateResult =
  | {
      ok: true;
      /** landing.p9.status 로 저장할 값 */
      status: P9Status;
      /** 검사 기록 id 와 검사 시각 (landing.p9.generationId·checkedAt) */
      generationId: string;
      checkedAt: string;
      /** 저장할 "사실이에요" 확인 키 (이전 것 + 이번 것) */
      confirmedIssueKeys: string[];
      /** 공개되는 문구에 대한 이슈 (화면 안내용) */
      issues: P9Issue[];
    }
  | { ok: false; reason: P9GateFailure; message: string; unresolved: P9Issue[] };

export interface P9GateInput {
  generation: Generation | null;
  /** 지금 공개될 문구 (resolvePublicCopy().items) */
  items: PublicCopyItem[];
  plan: PlanId;
  actorRole: UserRole;
  /** 전에 저장해 둔 확인 키 (landing.p9.confirmedIssueKeys) */
  previouslyConfirmed: string[];
  /** 이번에 원장님이 "사실이에요"를 누른 이슈 키 */
  newlyConfirmed: string[];
  now: Date;
}

const fail = (reason: P9GateFailure, message: string, unresolved: P9Issue[] = []): P9GateResult => ({
  ok: false,
  reason,
  message,
  unresolved,
});

export function evaluateP9Gate(input: P9GateInput): P9GateResult {
  const { generation, items } = input;
  const p9 = generation ? readP9(generation) : null;
  if (!generation || !p9 || p9.surface !== "landing") {
    return fail("missing", "공개 전 검사를 먼저 해 주세요.");
  }

  // 검사 범위·시점 확인
  const checkedPaths = new Set(p9.copyPaths);
  if (items.some((item) => !checkedPaths.has(item.path))) {
    return fail("stale", "검사한 뒤로 페이지 문구가 바뀌었어요. 다시 검사해 주세요.");
  }
  if (items.some((item) => item.updatedAt > generation.createdAt)) {
    return fail("stale", "검사한 뒤로 고친 문구가 있어요. 다시 검사해 주세요.");
  }
  const age = input.now.getTime() - new Date(generation.createdAt).getTime();
  if (!(age >= 0 && age <= P9_CHECK_VALID_MS)) {
    return fail("stale", "검사한 지 오래되었어요. 다시 검사해 주세요.");
  }

  // 검사 호출 실패: 코드 검사만 통과한 상태
  if (generation.p9Status === "failed" || !p9.output) {
    if (input.plan === "premium" && input.actorRole !== "manager") {
      return fail("needs_manager", "검사를 마치지 못했어요. 담당 매니저가 확인한 뒤 공개할 수 있어요.");
    }
    return {
      ok: true,
      status: "failed",
      generationId: generation.id,
      checkedAt: generation.createdAt,
      confirmedIssueKeys: [...new Set(input.previouslyConfirmed)],
      issues: [],
    };
  }

  // 지금 공개될 문구에 대한 이슈만 (quote 가 지금 문구 안에 실제로 있는 것만)
  const textByPath = new Map(items.map((item) => [item.path, item.text]));
  const issues = p9.output.issues.filter((issue) => {
    const text = textByPath.get(issue.path);
    return text !== undefined && issue.quote.length > 0 && text.includes(issue.quote);
  });

  // 이번에 확인한 키는 이 검사의 block 이슈인 것만 받는다
  const blockKeys = new Set(issues.filter((i) => i.severity === "block").map((i) => p9IssueKey(i.path, i.quote)));
  const confirmed = new Set([...input.previouslyConfirmed, ...input.newlyConfirmed.filter((key) => blockKeys.has(key))]);

  const unresolved = issues.filter((i) => i.severity === "block" && !confirmed.has(p9IssueKey(i.path, i.quote)));
  if (unresolved.length > 0) {
    return fail("blocked", "고쳐야 할 문구가 남아 있어요. 고치거나, 사실이면 '사실이에요'를 눌러 주세요.", unresolved);
  }

  const hasBlock = issues.some((i) => i.severity === "block");
  const hasWarn = issues.some((i) => i.severity === "warn");
  const status: P9Status = hasBlock ? "block" : hasWarn ? "warn" : "pass";
  return { ok: true, status, generationId: generation.id, checkedAt: generation.createdAt, confirmedIssueKeys: [...confirmed], issues };
}
