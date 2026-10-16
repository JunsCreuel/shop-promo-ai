"use client";

import { useState } from "react";
import type { P8Output, QuotaRemaining } from "@/lib/ai/types";
import { REPORT_STATUS_LABELS } from "@/lib/admin/labels";
import { MONTHLY_LIMITS } from "@/lib/admin/schemas";
import type { AdminMonthlyView } from "@/lib/admin/types";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { adminPaths, callApi } from "./api";
import { RemainingLine } from "./RemainingLine";

type AiOk<T> = { data: T; generationId: string | null; warnings: string[]; remaining: QuotaRemaining | null };
type Suggestion = P8Output["nextMonthSuggestions"][number];
type ReportStatus = "draft" | "confirmed" | "sent";

/**
 * 월간 리포트(P8): 매니저 메모·원장님 숫자 → AI 로 카카오톡 글 만들기 → 매니저가 고치고 확인 → 복사해서 보냄.
 * 자동으로 보내지 않는다. 복사 버튼은 "확인 완료"를 누른 뒤에 보인다 (engine-prompts.md P8).
 */
export function MonthlyReportPanel({
  shopId,
  monthly,
  onMonthly,
  remaining: initialRemaining,
}: {
  shopId: string;
  monthly: AdminMonthlyView;
  onMonthly: (m: AdminMonthlyView) => void;
  remaining: QuotaRemaining | null;
}) {
  const toast = useToast();
  const ym = monthly.yearMonth;
  const [managerNotes, setManagerNotes] = useState(monthly.managerNotes);
  const [ownerNumbers, setOwnerNumbers] = useState(monthly.ownerNumbers);
  const [message, setMessage] = useState(monthly.report?.kakaoMessage ?? "");
  const [suggestions, setSuggestions] = useState<Suggestion[]>(monthly.report?.nextMonthSuggestions ?? []);
  const [generating, setGenerating] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [saving, setSaving] = useState<ReportStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [freshWarnings, setFreshWarnings] = useState<string[] | null>(null);
  const [remaining, setRemaining] = useState(initialRemaining);

  const report = monthly.report;
  const changed = report !== null && (message !== report.kakaoMessage || JSON.stringify(suggestions) !== JSON.stringify(report.nextMonthSuggestions));
  const ready = !changed && (monthly.reportStatus === "confirmed" || monthly.reportStatus === "sent");
  const warnings = freshWarnings ?? monthly.reportWarnings;

  function applyMonthly(m: AdminMonthlyView) {
    onMonthly(m);
    setMessage(m.report?.kakaoMessage ?? "");
    setSuggestions(m.report?.nextMonthSuggestions ?? []);
  }

  async function generate() {
    setConfirmRegenerate(false);
    setGenerating(true);
    setError(null);
    try {
      const notes = await callApi<{ monthly: AdminMonthlyView }>(adminPaths.monthly(shopId, ym), "PATCH", { managerNotes, ownerNumbers });
      if (!notes.ok) return setError(notes.message);

      const ai = await callApi<AiOk<P8Output>>(adminPaths.aiMonthlyReport, "POST", { shopId, yearMonth: ym, managerNotes, ownerNumbers });
      if (!ai.ok) return setError(ai.message);
      if (ai.remaining) setRemaining(ai.remaining);
      if (!ai.generationId) return setError("리포트는 만들었지만 생성 기록이 없어 저장하지 못했어요. 다시 만들어 주세요.");

      const adopted = await callApi<{ monthly: AdminMonthlyView }>(adminPaths.monthlyReport(shopId, ym), "POST", {
        generationId: ai.generationId,
      });
      if (!adopted.ok) return setError(adopted.message);
      applyMonthly(adopted.monthly);
      setFreshWarnings(ai.warnings);
      toast.show("리포트 초안을 만들었어요. 읽어 보고 고쳐 주세요.", "success");
    } finally {
      setGenerating(false);
    }
  }

  async function save(status: ReportStatus) {
    setSaving(status);
    setError(null);
    const res = await callApi<{ monthly: AdminMonthlyView }>(adminPaths.monthlyReport(shopId, ym), "PUT", {
      kakaoMessage: message,
      nextMonthSuggestions: suggestions,
      status,
      baseGenerationId: monthly.reportGenerationId,
    });
    setSaving(null);
    if (!res.ok) return setError(res.message);
    applyMonthly(res.monthly);
    toast.show(status === "sent" ? "보냄으로 표시했어요" : status === "confirmed" ? "확인 완료! 이제 복사해서 보내 주세요" : "저장했어요", "success");
  }

  const over = message.length > MONTHLY_LIMITS.kakaoRecommended;
  // 서버 규칙과 같게: 글은 비면 안 되고, 제안 제목도 비면 안 된다
  const invalid = !message.trim() || suggestions.some((s) => !s.title.trim());

  return (
    <Card
      title="월간 리포트"
      description="원장님께 카카오톡으로 보낼 이번 달 요약과 다음 달 제안이에요. 자동으로 보내지 않아요."
      actions={
        <Badge tone={monthly.reportStatus === "sent" ? "success" : monthly.reportStatus === "confirmed" ? "info" : "neutral"}>
          {REPORT_STATUS_LABELS[monthly.reportStatus]}
        </Badge>
      }
    >
      <div className="space-y-4">
        <FormField
          label="매니저 메모"
          htmlFor="report-manager-notes"
          help="방문 때 해 드린 일, 이번 달 의미 있었던 일을 적어 주세요."
          aside={`${managerNotes.length} / ${MONTHLY_LIMITS.managerNotes}`}
        >
          <Textarea
            id="report-manager-notes"
            rows={3}
            maxLength={MONTHLY_LIMITS.managerNotes}
            value={managerNotes}
            onChange={(e) => setManagerNotes(e.target.value)}
          />
        </FormField>
        <FormField
          label="원장님이 알려 주신 숫자 (선택)"
          htmlFor="report-owner-numbers"
          help="예: 평일 낮 예약 6건. 적은 숫자만 글에 쓰여요."
          aside={`${ownerNumbers.length} / ${MONTHLY_LIMITS.ownerNumbers}`}
        >
          <Textarea
            id="report-owner-numbers"
            rows={2}
            maxLength={MONTHLY_LIMITS.ownerNumbers}
            value={ownerNumbers}
            onChange={(e) => setOwnerNumbers(e.target.value)}
          />
        </FormField>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <RemainingLine remaining={remaining} />
          <Button onClick={() => (report ? setConfirmRegenerate(true) : generate())} loading={generating}>
            <Icon name="sparkle" className="h-5 w-5" />
            {report ? "리포트 다시 만들기" : "리포트 만들기"}
          </Button>
        </div>

        {error && <Notice tone="danger">{error}</Notice>}

        {report && (
          <div className="space-y-4 border-t border-line pt-4">
            {warnings.length > 0 && (
              <Notice tone="warning" title="보내기 전에 확인해 주세요">
                <ul className="list-disc pl-5">
                  {warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Notice>
            )}
            <FormField
              label="카카오톡으로 보낼 글"
              htmlFor="report-message"
              help={over ? `${MONTHLY_LIMITS.kakaoRecommended}자 이내를 권해요. 조금 줄여 주세요.` : "숫자는 알려 주신 것만 쓰여 있는지 확인해 주세요."}
              aside={
                <span className={cn(over && "font-semibold text-red-700")}>
                  {message.length} / {MONTHLY_LIMITS.kakaoRecommended}
                </span>
              }
            >
              <Textarea
                id="report-message"
                rows={12}
                maxLength={MONTHLY_LIMITS.kakaoMessage}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </FormField>
            {report.numbersUsed.length > 0 && (
              <p className="text-xs text-muted">AI 가 글에 쓴 숫자: {report.numbersUsed.join(", ")}</p>
            )}

            <div className="space-y-3">
              <p className="text-[15px] font-semibold">다음 달 제안</p>
              {suggestions.map((s, i) => (
                <div key={i} className="space-y-2 rounded-xl bg-subtle p-3">
                  <p className="text-sm font-semibold text-muted">제안 {i + 1}</p>
                  <Input
                    aria-label={`제안 ${i + 1} 제목`}
                    maxLength={MONTHLY_LIMITS.suggestionTitle}
                    value={s.title}
                    onChange={(e) => setSuggestions((list) => list.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
                  />
                  <Textarea
                    aria-label={`제안 ${i + 1} 이유`}
                    rows={2}
                    maxLength={MONTHLY_LIMITS.suggestionWhy}
                    value={s.why}
                    onChange={(e) => setSuggestions((list) => list.map((x, j) => (j === i ? { ...x, why: e.target.value } : x)))}
                  />
                  <Input
                    aria-label={`제안 ${i + 1} 원장님이 해 주실 일`}
                    placeholder="원장님이 해 주실 일 (없으면 비워 두세요)"
                    maxLength={MONTHLY_LIMITS.suggestionAction}
                    value={s.ownerAction}
                    onChange={(e) => setSuggestions((list) => list.map((x, j) => (j === i ? { ...x, ownerAction: e.target.value } : x)))}
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              {!ready && (
                <>
                  <Button variant="secondary" onClick={() => save("draft")} loading={saving === "draft"} disabled={invalid || saving !== null}>
                    초안으로 저장
                  </Button>
                  <Button onClick={() => save("confirmed")} loading={saving === "confirmed"} disabled={invalid || saving !== null}>
                    <Icon name="check" className="h-5 w-5" />
                    확인 완료
                  </Button>
                </>
              )}
              {ready && (
                <>
                  <CopyButton text={message} label="카톡용 복사" copiedLabel="복사했어요" size="md" variant="primary" />
                  {monthly.reportStatus !== "sent" && (
                    <Button variant="secondary" onClick={() => save("sent")} loading={saving === "sent"} disabled={saving !== null}>
                      보냈어요
                    </Button>
                  )}
                </>
              )}
            </div>
            {invalid && <p className="text-right text-sm text-red-700">글과 제안 제목을 비워 둘 수 없어요.</p>}
            {!ready && <p className="text-right text-xs text-muted">글을 읽어 보고 &quot;확인 완료&quot;를 누르면 복사 버튼이 보여요.</p>}
          </div>
        )}
      </div>

      <Modal
        open={confirmRegenerate}
        onClose={() => setConfirmRegenerate(false)}
        title="리포트를 다시 만들까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRegenerate(false)}>
              취소
            </Button>
            <Button onClick={generate}>다시 만들기</Button>
          </>
        }
      >
        <p className="text-[15px] leading-relaxed">지금 글(고친 내용 포함)은 새 초안으로 바뀌고, 이번 달 생성 횟수가 1회 쓰여요.</p>
      </Modal>
    </Card>
  );
}
