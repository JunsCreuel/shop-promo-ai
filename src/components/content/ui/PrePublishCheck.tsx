"use client";

import { useMemo, useState } from "react";
import { Button, Notice } from "@/components/ui";
import type { P9Issue } from "@/lib/ai/types";
import type { CheckData } from "@/lib/types/api";
import { AiErrorNotice } from "./AiErrorNotice";
import { useAiCall } from "./hooks";

export interface CheckItem {
  /**
   * 문구 위치. 모듈 A 의 검사 규칙과 같은 이름을 쓴다.
   * 인스타그램: hook, body, bookingGuide, imageText, hashtags[0]… / 플레이스: introText, placeKeywords[0]…, title, body / 답글: reply
   */
  path: string;
  /** 화면에 보일 이름. 예: "첫 줄" */
  label: string;
  text: string;
  /** ai = AI 가 쓴 그대로, owner = 원장님이 고침 */
  source: "ai" | "owner";
}

const ISSUE_LABELS: Record<P9Issue["issueType"], string> = {
  unsupportedFact: "가게 정보에 없는 내용",
  numberExpression: "숫자·가격 표현",
  unconditionalOffer: "조건 없는 혜택처럼 보임",
  medicalClaim: "의료·효과 단정 표현",
  avoidWordVariant: "쓰지 않기로 한 말",
  toneMismatch: "말투",
  instructionLeak: "이상한 안내 문장",
};

interface Checked {
  data: CheckData;
  warnings: string[];
  key: string;
}

/**
 * 올리기 전 검사 (P9, 횟수에 들어가지 않음). 결과는 참고용이며, 고칠지는 원장님이 정한다. 글을 자동으로 바꾸지 않는다.
 * 저장된 초안(targetId)을 기준으로 검사해야 서버가 칸마다 맞는 규칙(이모지·줄바꿈·혜택 표현)을 쓴다.
 * 그래서 아직 저장하지 않았으면 먼저 저장하고 검사한다.
 */
export function PrePublishCheck({
  shopId,
  surface,
  targetId,
  ensureSaved,
  items,
}: {
  shopId: string;
  surface: "instagram" | "place" | "reviewReply";
  /** 저장된 초안 id (없으면 ensureSaved 로 먼저 저장) */
  targetId: string | null;
  /** 초안을 저장하고 id 를 돌려준다 (실패하면 null) */
  ensureSaved: () => Promise<string | null>;
  items: CheckItem[];
}) {
  const { loading, failure, run } = useAiCall<CheckData>("/api/ai/check");
  const [saving, setSaving] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(null);
  const key = useMemo(() => JSON.stringify(items.map((i) => [i.path, i.text])), [items]);
  const stale = checked !== null && checked.key !== key;

  function labelOf(path: string) {
    const base = path.replace(/\[\d+\]$/, "");
    return items.find((i) => i.path === path)?.label ?? items.find((i) => i.path.replace(/\[\d+\]$/, "") === base)?.label ?? "문구";
  }

  async function check() {
    let id = targetId;
    if (!id) {
      setSaving(true);
      id = await ensureSaved();
      setSaving(false);
      if (!id) return;
    }
    const res = await run({
      shopId,
      surface,
      targetId: id,
      copy: items.filter((i) => i.text.trim()).map(({ path, text, source }) => ({ path, text, source })),
    });
    if (res.ok) setChecked({ data: res.data, warnings: res.warnings, key });
  }

  const verdict = checked?.data.result.verdict;
  const issues = checked?.data.result.issues ?? [];
  return (
    <div className="space-y-3" data-testid="prepublish-check">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={check} loading={loading || saving} disabled={items.every((i) => !i.text.trim())}>
          {targetId ? "올리기 전 검사하기" : "저장하고 검사하기"}
        </Button>
        <span className="text-sm text-muted">횟수에 들어가지 않아요</span>
      </div>
      {failure && <AiErrorNotice failure={failure} />}
      {checked && stale && <Notice tone="info">글을 고쳤어요. 올리기 전에 한 번 더 검사해 주세요.</Notice>}
      {checked && !stale && verdict === "pass" && (
        <Notice tone="success" title="검사를 통과했어요">
          {checked.data.status === "failed" ? "AI 검사는 하지 못해서 기본 검사만 했어요. 한 번 더 읽어 보고 올려 주세요." : "확인해 보시고 올려 주세요."}
        </Notice>
      )}
      {checked && !stale && verdict !== "pass" && (
        <Notice
          tone={verdict === "block" ? "danger" : "warning"}
          title={verdict === "block" ? "이대로 올리지 마세요. 아래 부분을 고쳐 주세요" : "한 번 더 보면 좋은 부분이 있어요"}
        >
          {issues.length > 0 && (
            <ul className="mt-1 space-y-2">
              {issues.map((issue, i) => (
                <li key={`${issue.path}-${i}`} className="rounded-lg bg-white/60 p-2">
                  <p className="font-semibold">
                    {labelOf(issue.path)} · {ISSUE_LABELS[issue.issueType] ?? "확인 필요"}
                  </p>
                  {issue.quote && <p className="mt-0.5">“{issue.quote}”</p>}
                  <p className="mt-0.5">{issue.reason}</p>
                  {issue.suggestion && issue.suggestion !== "삭제" && <p className="mt-0.5">이렇게 바꿔 보세요: {issue.suggestion}</p>}
                  {issue.suggestion === "삭제" && <p className="mt-0.5">이 부분은 빼는 것이 좋아요.</p>}
                </li>
              ))}
            </ul>
          )}
          {checked.warnings.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {checked.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          {issues.length === 0 && checked.warnings.length === 0 && <p>글자 수나 형식(이모지·줄바꿈)에 맞지 않는 부분이 있어요.</p>}
        </Notice>
      )}
    </div>
  );
}
