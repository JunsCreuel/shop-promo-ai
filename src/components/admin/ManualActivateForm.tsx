"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PLAN_ORDER, PLANS } from "@/config/plans";
import type { PlanId } from "@/lib/types";
import { addDays, formatKoreanDate } from "@/lib/utils/time";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { adminPaths, callApi } from "./api";

const NOTE_MAX = 200;

/**
 * 요금제 수동 활성화 (PG 심사 전, 계좌이체로 받은 가게 등 — mvp-spec "PG 심사가 늦어지면").
 * 서버 API 는 모듈 F 의 POST /api/billing/manual-activate { shopId, plan, periodEnd, note }.
 * periodEnd = 이용 마지막 날(한국 날짜). 서버가 오늘~400일 안인지 다시 확인한다.
 * 금액은 여기서 다루지 않는다 (가격은 아직 정하지 않음). 서버가 매니저인지·가게 권한을 다시 확인한다.
 */
export function ManualActivateForm({
  shopId,
  shopName,
  currentPlan,
  today,
}: {
  shopId: string;
  shopName: string;
  currentPlan: PlanId;
  /** 한국 날짜 "YYYY-MM-DD" (서버가 넘김) */
  today: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [plan, setPlan] = useState<PlanId>(currentPlan);
  const [periodEnd, setPeriodEnd] = useState(addDays(today, 30));
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function activate() {
    setPending(true);
    setError(null);
    const res = await callApi<{ message?: string }>(adminPaths.manualActivate, "POST", {
      shopId,
      plan,
      periodEnd,
      ...(note.trim() ? { note: note.trim() } : {}),
    });
    setPending(false);
    setConfirming(false);
    if (!res.ok) {
      setError(
        res.status === 404 || res.status === 501
          ? "수동 활성화 기능이 아직 준비 중이에요. (결제 모듈 연결 전)"
          : res.message,
      );
      return;
    }
    setNote("");
    toast.show(res.message ?? `${PLANS[plan].name} 요금제로 수동 활성화했어요`, "success");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="요금제" htmlFor="manual-plan">
          <Select
            id="manual-plan"
            value={plan}
            onChange={(e) => setPlan(e.target.value as PlanId)}
            options={PLAN_ORDER.map((p) => ({ value: p, label: PLANS[p].name }))}
          />
        </FormField>
        <FormField label="이용 마지막 날" htmlFor="manual-period-end" help="이 날이 끝날 때까지 쓸 수 있어요.">
          <Input
            id="manual-period-end"
            type="date"
            value={periodEnd}
            min={today}
            max={addDays(today, 400)}
            onChange={(e) => setPeriodEnd(e.target.value)}
          />
        </FormField>
        <FormField label="메모 (선택)" htmlFor="manual-note" aside={`${note.length} / ${NOTE_MAX}`} className="sm:col-span-2">
          <Input
            id="manual-note"
            value={note}
            maxLength={NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
            placeholder="예: 11월분 계좌이체 확인"
          />
        </FormField>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex justify-end">
        <Button variant="secondary" onClick={() => setConfirming(true)} disabled={!periodEnd}>
          수동으로 활성화하기
        </Button>
      </div>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title="수동으로 활성화할까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={pending}>
              취소
            </Button>
            <Button onClick={activate} loading={pending}>
              활성화
            </Button>
          </>
        }
      >
        <p className="text-[15px] leading-relaxed">
          <strong>{shopName || "이 가게"}</strong>의 구독을 <strong>{PLANS[plan].name}</strong> 요금제, &quot;이용 중(수동)&quot; 상태로
          바꿔요. {periodEnd && <>이용 마지막 날은 <strong>{formatKoreanDate(periodEnd)}</strong>이에요. </>}입금을 확인한 뒤에만 눌러
          주세요. 자동결제는 하지 않아요.
        </p>
      </Modal>
    </div>
  );
}
