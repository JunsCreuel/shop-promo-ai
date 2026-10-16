"use client";

import Link from "next/link";
import { useState } from "react";
import type { P7Output, QuotaRemaining } from "@/lib/ai/types";
import { PLAN_STATUS_LABELS } from "@/lib/admin/labels";
import { planToEdits } from "@/lib/admin/planEdits";
import { MONTHLY_LIMITS, type PlanEdits } from "@/lib/admin/schemas";
import type { AdminMonthlyView, ShopRefNames } from "@/lib/admin/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { adminPaths, callApi } from "./api";
import { PlanEditor } from "./PlanEditor";
import { PlanView } from "./PlanView";
import { RemainingLine } from "./RemainingLine";

export interface VisitChoice {
  id: string;
  label: string;
}

type AiOk<T> = { data: T; generationId: string | null; warnings: string[]; remaining: QuotaRemaining | null };

/**
 * 월간 계획(P7, plan 모드): 방문 메모 고르기 → AI 로 계획 만들기 → 고치기 → 확정.
 * 1) 고른 방문·지난달 메모를 이 달 문서에 저장 (PATCH /api/admin/.../monthly/[ym])
 * 2) POST /api/ai/monthly-plan (모듈 A — 요금제·횟수·검사는 그쪽 서버가 확인)
 * 3) 만든 생성 기록을 이 달의 계획 초안으로 저장 (POST .../plan { generationId }) — 서버가 기록에서 직접 읽음
 */
export function MonthlyPlanPanel({
  shopId,
  monthly,
  onMonthly,
  visits,
  refs,
  today,
  remaining: initialRemaining,
}: {
  shopId: string;
  monthly: AdminMonthlyView;
  onMonthly: (m: AdminMonthlyView) => void;
  visits: VisitChoice[];
  refs: ShopRefNames;
  today: string;
  remaining: QuotaRemaining | null;
}) {
  const toast = useToast();
  const ym = monthly.yearMonth;
  const [visitId, setVisitId] = useState(monthly.visitId && visits.some((v) => v.id === monthly.visitId) ? monthly.visitId : (visits[0]?.id ?? ""));
  const [lastMonthNotes, setLastMonthNotes] = useState(monthly.lastMonthNotes);
  const [generating, setGenerating] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [freshWarnings, setFreshWarnings] = useState<string[] | null>(null);
  const [remaining, setRemaining] = useState(initialRemaining);
  const [unsavedPlan, setUnsavedPlan] = useState<P7Output | null>(null);

  async function generate() {
    setConfirmRegenerate(false);
    setGenerating(true);
    setError(null);
    setUnsavedPlan(null);
    try {
      const notes = await callApi<{ monthly: AdminMonthlyView }>(adminPaths.monthly(shopId, ym), "PATCH", { lastMonthNotes, visitId });
      if (!notes.ok) return setError(notes.message);

      const ai = await callApi<AiOk<P7Output>>(adminPaths.aiMonthlyPlan, "POST", { shopId, yearMonth: ym, mode: "plan", visitId });
      if (!ai.ok) return setError(ai.message);
      if (ai.remaining) setRemaining(ai.remaining);
      if (!ai.generationId) {
        setUnsavedPlan(ai.data);
        return setError("계획은 만들었지만 생성 기록이 없어 저장하지 못했어요. 다시 만들어 주세요.");
      }

      const adopted = await callApi<{ monthly: AdminMonthlyView }>(adminPaths.monthlyPlan(shopId, ym), "POST", {
        generationId: ai.generationId,
        visitId,
      });
      if (!adopted.ok) return setError(adopted.message);
      onMonthly(adopted.monthly);
      setFreshWarnings(ai.warnings);
      setEditing(false);
      toast.show("이번 달 계획 초안을 만들었어요", "success");
    } finally {
      setGenerating(false);
    }
  }

  async function save(edits: PlanEdits, status: "draft" | "confirmed") {
    setSaving(true);
    setError(null);
    const clean = (list: string[]) => list.map((s) => s.trim()).filter(Boolean);
    const body = {
      edits: {
        ...edits,
        setupTasks: clean(edits.setupTasks),
        ownerAsks: clean(edits.ownerAsks),
        checkMetrics: clean(edits.checkMetrics),
        nextVisitChecks: clean(edits.nextVisitChecks),
      },
      status,
      baseGenerationId: monthly.planGenerationId,
    };
    const res = await callApi<{ monthly: AdminMonthlyView }>(adminPaths.monthlyPlan(shopId, ym), "PUT", body);
    setSaving(false);
    if (!res.ok) return setError(res.message);
    onMonthly(res.monthly);
    setEditing(false);
    toast.show(status === "confirmed" ? "계획을 확정했어요" : "초안으로 저장했어요", "success");
  }

  const warnings = freshWarnings ?? monthly.planWarnings;

  return (
    <Card
      title="월간 콘텐츠 계획"
      description="방문 메모로 이번 달 주차별 인스타그램·배너·플레이스 소식 계획을 세워요. 매니저만 보는 내부 계획표예요."
      actions={<Badge tone={monthly.planStatus === "confirmed" ? "success" : "neutral"}>{PLAN_STATUS_LABELS[monthly.planStatus]}</Badge>}
    >
      <div className="space-y-4">
        {visits.length === 0 ? (
          <Notice tone="warning" title="먼저 방문 기록을 남겨 주세요">
            계획은 방문 메모(가게 분위기, 원장님 고민, 이번 달 일정 등)로 만들어요.{" "}
            <Link href={`/admin/shops/${shopId}/visits`} className="font-semibold underline">
              방문 기록 남기기
            </Link>
          </Notice>
        ) : (
          <>
            <FormField label="쓸 방문 메모" htmlFor="plan-visit">
              <Select id="plan-visit" value={visitId} onChange={(e) => setVisitId(e.target.value)} options={visits.map((v) => ({ value: v.id, label: v.label }))} />
            </FormField>
            <FormField
              label="지난달 성과 메모 (선택)"
              htmlFor="plan-last-month"
              help="원장님이 알려 주신 지난달 숫자나 반응을 적으면 계획에 참고해요."
              aside={`${lastMonthNotes.length} / ${MONTHLY_LIMITS.lastMonthNotes}`}
            >
              <Textarea
                id="plan-last-month"
                rows={3}
                maxLength={MONTHLY_LIMITS.lastMonthNotes}
                value={lastMonthNotes}
                onChange={(e) => setLastMonthNotes(e.target.value)}
              />
            </FormField>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <RemainingLine remaining={remaining} />
              <Button onClick={() => (monthly.plan ? setConfirmRegenerate(true) : generate())} loading={generating} disabled={!visitId}>
                <Icon name="sparkle" className="h-5 w-5" />
                {monthly.plan ? "계획 다시 만들기" : "계획 만들기"}
              </Button>
            </div>
          </>
        )}

        {error && <Notice tone="danger">{error}</Notice>}
        {warnings.length > 0 && (monthly.plan || unsavedPlan) && (
          <Notice tone="warning" title="서버 검사에서 확인할 점이 있어요">
            <ul className="list-disc pl-5">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Notice>
        )}

        {unsavedPlan && <PlanView plan={unsavedPlan} refs={refs} today={today} />}

        {monthly.plan &&
          (editing ? (
            <PlanEditor plan={monthly.plan} pending={saving} onSave={save} onCancel={() => setEditing(false)} />
          ) : (
            <div className="space-y-4 border-t border-line pt-4">
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  <Icon name="edit" className="h-4 w-4" />
                  고치기
                </Button>
                {monthly.planStatus !== "confirmed" && (
                  <Button size="sm" loading={saving} onClick={() => monthly.plan && save(planToEdits(monthly.plan), "confirmed")}>
                    <Icon name="check" className="h-4 w-4" />
                    이대로 확정
                  </Button>
                )}
              </div>
              <PlanView plan={monthly.plan} refs={refs} today={today} />
            </div>
          ))}
      </div>

      <Modal
        open={confirmRegenerate}
        onClose={() => setConfirmRegenerate(false)}
        title="계획을 다시 만들까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRegenerate(false)}>
              취소
            </Button>
            <Button onClick={generate}>다시 만들기</Button>
          </>
        }
      >
        <p className="text-[15px] leading-relaxed">지금 계획(고친 내용 포함)은 새 초안으로 바뀌고, 이번 달 생성 횟수가 1회 쓰여요.</p>
      </Modal>
    </Card>
  );
}
