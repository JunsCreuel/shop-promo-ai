import type { ServerCheckFinding } from "@/lib/ai/types";
import { checkCopy, type CheckShopContext, type CopyRules } from "./copy";
import { normalizeForCompare } from "./text";

/**
 * 후보 여러 개를 한 번에 검사한다 (공통 코드 검사 + 중복 검사).
 * 같은 칸 후보끼리, 그리고 지금 문구(currentText)와 정규화 후 같으면 뒤의 것을 지운다.
 */

export interface CandidateVerdict {
  /** 모델이 낸 순번 */
  index: number;
  /** 정리한 문구 */
  text: string;
  ok: boolean;
  needsCheck: boolean;
  findings: ServerCheckFinding[];
}

export function checkCandidates(
  candidates: string[],
  ctx: CheckShopContext,
  rulesFor: (index: number) => CopyRules,
  options: { currentText?: string } = {},
): CandidateVerdict[] {
  const seen = new Set<string>();
  const current = options.currentText ? normalizeForCompare(options.currentText) : null;
  return candidates.map((raw, index) => {
    const rules = rulesFor(index);
    const result = checkCopy(raw, ctx, rules);
    const findings = [...result.findings];
    const key = normalizeForCompare(result.text);
    if (key && seen.has(key)) {
      findings.push({ path: rules.path, kind: "duplicate", action: "remove", text: result.text, reason: "다른 후보와 같은 문구예요." });
    } else if (key && current && key === current && !result.needsCheck) {
      findings.push({ path: rules.path, kind: "duplicate", action: "remove", text: result.text, reason: "지금 문구와 같아요." });
    }
    if (key) seen.add(key);
    return {
      index,
      text: result.text,
      ok: !findings.some((f) => f.action === "remove"),
      needsCheck: result.needsCheck,
      findings,
    };
  });
}

/** 경고(warn)만 모은다 */
export function warningsOf(verdicts: Array<{ findings: ServerCheckFinding[] }>): ServerCheckFinding[] {
  return verdicts.flatMap((v) => v.findings.filter((f) => f.action === "warn"));
}

/** 탈락 이유를 한 줄로 */
export function rejectReason(findings: ServerCheckFinding[]): string {
  const reasons = findings.filter((f) => f.action === "remove").map((f) => f.reason);
  return [...new Set(reasons)].join(" / ");
}
