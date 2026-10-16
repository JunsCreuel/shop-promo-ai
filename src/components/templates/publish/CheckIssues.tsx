"use client";

import Link from "next/link";
import { useState } from "react";
import type { P9Issue } from "@/lib/ai/types";
import { p9IssueKey } from "@/lib/db/contentKeys";
import { slotAnchorHref } from "@/lib/templates/readiness";
import type { AdoptRequest, SlotEditRequest } from "@/lib/templates/requests";
import type { CopySource } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { useToast } from "@/components/ui/Toast";
import { postJson } from "../editor/api";

const ISSUE_LABELS: Record<P9Issue["issueType"], string> = {
  unsupportedFact: "가게 정보에 없는 내용",
  numberExpression: "숫자 표현",
  unconditionalOffer: "조건 없이 보이는 혜택",
  medicalClaim: "의료·효과 표현",
  avoidWordVariant: "쓰지 않기로 한 말",
  toneMismatch: "말투",
  instructionLeak: "이상한 글",
};

/**
 * 공개 전 검사(P9)에서 나온 문제 목록.
 * - "이렇게 바꾸기": 검사가 제안한 문구로 바꾼다 (POST /api/landing/adopt, 그 검사 기록의 제안만 받음)
 * - block 이슈는 고치거나 "사실이에요"로 확인해야 공개할 수 있다 (확인은 공개할 때 서버에 기록)
 * - 문구를 바꾸면 검사를 다시 해야 한다 → onChanged()
 */
export function CheckIssues({
  shopId,
  checkGenerationId,
  issues,
  slotLabels,
  sources,
  confirmed,
  onToggleConfirm,
  onChanged,
}: {
  shopId: string;
  checkGenerationId: string;
  issues: P9Issue[];
  slotLabels: Record<string, string>;
  sources: Record<string, CopySource>;
  confirmed: Set<string>;
  onToggleConfirm: (key: string) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function applySuggestion(issue: P9Issue) {
    const key = p9IssueKey(issue.path, issue.quote);
    setBusy(key);
    const remove = issue.suggestion.trim() === "삭제";
    const res = remove
      ? await postJson("/api/landing/slot", { shopId, slotId: issue.path, text: "" } satisfies SlotEditRequest)
      : await postJson("/api/landing/adopt", {
          shopId,
          generationId: checkGenerationId,
          picks: [{ slotId: issue.path, text: issue.suggestion }],
        } satisfies AdoptRequest);
    setBusy(null);
    if (!res.ok) return toast.show(res.message, "error");
    toast.show(remove ? "문구를 지웠어요. 다시 검사해 주세요." : "문구를 바꿨어요. 다시 검사해 주세요.", "success");
    onChanged();
  }

  return (
    <ul className="space-y-3" aria-label="검사 결과">
      {issues.map((issue) => {
        const key = p9IssueKey(issue.path, issue.quote);
        const isBlock = issue.severity === "block";
        const suggestion = issue.suggestion.trim();
        return (
          <li key={key} className="rounded-2xl border border-line bg-surface p-4" data-testid="check-issue">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={isBlock ? "danger" : "warning"}>{isBlock ? "고쳐야 해요" : "확인해 보세요"}</Badge>
              <Badge>{ISSUE_LABELS[issue.issueType]}</Badge>
              <span className="text-sm font-semibold text-ink">{slotLabels[issue.path] ?? issue.path}</span>
              {sources[issue.path] === "owner" && <span className="text-xs text-muted">(직접 쓴 문구)</span>}
            </div>
            <p className="mt-2 rounded-lg bg-subtle px-3 py-2 text-[15px] text-ink">“{issue.quote}”</p>
            <p className="mt-2 text-[15px] leading-relaxed text-ink">{issue.reason}</p>

            {suggestion && suggestion !== "삭제" && (
              <p className="mt-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-[15px] text-brand-900">
                <span className="mr-1 text-sm font-semibold">이렇게 바꿔 보세요:</span>
                {suggestion}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {suggestion && (
                <Button size="md" variant="secondary" loading={busy === key} disabled={busy !== null} onClick={() => applySuggestion(issue)}>
                  {suggestion === "삭제" ? "이 문구 지우기" : "이렇게 바꾸기"}
                </Button>
              )}
              <Link
                href={slotAnchorHref(issue.path)}
                className="inline-flex min-h-11 items-center px-2 text-[15px] font-semibold text-brand-700 hover:underline"
              >
                문구 화면에서 고치기
              </Link>
            </div>

            {isBlock && (
              <div className="mt-3 border-t border-line pt-3">
                <Checkbox
                  id={`confirm-${key}`}
                  checked={confirmed.has(key)}
                  onChange={() => onToggleConfirm(key)}
                  label="사실이에요 (고치지 않고 공개할게요)"
                  description="가게에서 실제로 그런 경우에만 눌러 주세요. 확인한 내용은 기록돼요."
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
