import type { P9CopyItem, P9Issue, P9IssueType, P9Output, P9Params, ServerCheckFinding, ServerCheckKind } from "@/lib/ai/types";
import { tidySpaces } from "../format";
import { stripControlChars } from "../text";

/**
 * 공개 전 검사(P9) 결과 검증. engine-prompts.md "P9 서버에서 확인할 것".
 * - path 가 copyPaths 안에 있고, quote 가 그 path 의 text 안에 실제로 있는지. 없으면 그 issue 는 버린다 (검사기가 지어낸 문제)
 * - verdict 는 서버가 남은 issue 의 severity 로 다시 계산한다
 */

export function verdictOf(issues: Array<Pick<P9Issue, "severity">>): P9Output["verdict"] {
  if (issues.some((i) => i.severity === "block")) return "block";
  if (issues.length > 0) return "warn";
  return "pass";
}

export interface P9Validation {
  issues: P9Issue[];
  /** 버린 issue 수 (path 가 없거나 quote 가 text 에 없음) */
  dropped: number;
}

export function validateP9Issues(output: P9Output, params: P9Params, copy: P9CopyItem[]): P9Validation {
  const allowed = new Set(params.copyPaths);
  const textByPath = new Map(copy.map((c) => [c.path, c.text]));
  const issues: P9Issue[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const issue of output.issues ?? []) {
    const text = textByPath.get(issue.path);
    const quote = issue.quote ?? "";
    if (!allowed.has(issue.path) || text === undefined || !quote.trim() || !text.includes(quote)) {
      dropped += 1;
      continue;
    }
    const key = `${issue.path}::${quote}::${issue.issueType}`;
    if (seen.has(key)) continue;
    seen.add(key);
    issues.push({
      path: issue.path,
      issueType: issue.issueType,
      severity: issue.severity,
      quote,
      reason: tidySpaces(stripControlChars(issue.reason ?? "", { keepNewlines: false })).slice(0, 400),
      suggestion: tidySpaces(stripControlChars(issue.suggestion ?? "", { keepNewlines: false })).slice(0, 400),
    });
  }
  return { issues, dropped };
}

/** 서버 코드 검사 결과를 P9 issue 모양으로 (화면이 한 목록으로 보여 주게). 맞는 종류가 없으면 null */
const KIND_TO_ISSUE: Partial<Record<ServerCheckKind, P9IssueType>> = {
  number: "numberExpression",
  numberWord: "numberExpression",
  priceLevel: "unconditionalOffer",
  unconditionalOffer: "unconditionalOffer",
  bannedClaim: "medicalClaim",
  avoidWord: "avoidWordVariant",
  regionGuess: "unsupportedFact",
  bookingRoute: "unsupportedFact",
  needsCheck: "unsupportedFact",
  placeholder: "instructionLeak",
  contact: "instructionLeak",
};

/** 서버 검사 결과 → P9 issue. path 는 copy 의 path, quote 는 그 글 전체(어느 부분인지 모를 때) */
export function serverFindingToIssue(finding: ServerCheckFinding, copyPath: string, text: string): P9Issue | null {
  const issueType = KIND_TO_ISSUE[finding.kind];
  if (!issueType) return null;
  return {
    path: copyPath,
    issueType,
    severity: finding.action === "remove" ? "block" : "warn",
    quote: text,
    reason: finding.reason,
    suggestion: "",
  };
}
