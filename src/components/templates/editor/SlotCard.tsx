"use client";

import { useState } from "react";
import type { QuotaRemaining } from "@/lib/ai/types";
import type { SlotRequest, SlotResponse } from "@/lib/types/api";
import type { AdoptRequest, SlotEditRequest } from "@/lib/templates/requests";
import { graphemeLength, isNeedsCheck } from "@/lib/templates/text";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { postJson } from "./api";
import { MissingInfoList } from "./MissingInfoList";
import type { CandidateSet, EditorSlot } from "./types";

/**
 * 글 칸 하나: 지금 문구, AI 후보 고르기, 직접 고치기, "이 칸 다시 만들기"(P2).
 * 저장이 끝나면 onSaved() → 화면을 새로 그린다.
 */
export function SlotCard({
  shopId,
  slot,
  candidates,
  onCandidates,
  onSaved,
  onQuota,
  compact = false,
}: {
  shopId: string;
  slot: EditorSlot;
  /** 이 칸에만 보여 줄 후보 (짝 칸 후보를 묶어서 보여 줄 때는 null) */
  candidates: CandidateSet | null;
  onCandidates: (slotId: string, set: CandidateSet) => void;
  onSaved: () => void;
  onQuota: (remaining: QuotaRemaining | null) => void;
  /** 짝 칸 안에 들어갈 때 테두리 없이 */
  compact?: boolean;
}) {
  const toast = useToast();
  const [mode, setMode] = useState<"view" | "edit" | "regen">("view");
  const [draft, setDraft] = useState(slot.adopted?.text ?? "");
  const [request, setRequest] = useState("");
  /** 지금 하는 일: "save", "regen", 또는 고르는 중인 후보 문구 */
  const [busy, setBusy] = useState<string | null>(null);

  const current = slot.adopted?.text ?? "";
  const draftLength = graphemeLength(draft.trim());
  const tooLong = draftLength > slot.maxChars;
  const usable = candidates?.candidates.filter((c) => !isNeedsCheck(c)) ?? [];
  // 후보가 지금 문구 하나뿐이면 같은 글을 두 번 보여 주지 않는다
  const showList = usable.some((c) => c !== current);
  const aiNeedsInfo = Boolean(candidates && candidates.candidates.some((c) => isNeedsCheck(c)));

  async function adopt(text: string) {
    if (!candidates) return;
    setBusy(text);
    const res = await postJson("/api/landing/adopt", {
      shopId,
      generationId: candidates.generationId,
      picks: [{ slotId: slot.slotId, text }],
    } satisfies AdoptRequest);
    setBusy(null);
    if (!res.ok) return toast.show(res.message, "error");
    toast.show("문구를 바꿨어요", "success");
    onSaved();
  }

  async function saveDraft(text: string) {
    setBusy("save");
    const res = await postJson("/api/landing/slot", { shopId, slotId: slot.slotId, text } satisfies SlotEditRequest);
    setBusy(null);
    if (!res.ok) return toast.show(res.message, "error");
    toast.show(text.trim() ? "직접 고친 문구를 저장했어요" : "칸을 비웠어요", "success");
    setMode("view");
    onSaved();
  }

  async function regenerate() {
    setBusy("regen");
    const res = await postJson<Extract<SlotResponse, { ok: true }>>("/api/ai/slot", {
      shopId,
      surface: "landing",
      slotId: slot.slotId,
      currentText: current,
      ownerRequest: request.trim() || undefined,
    } satisfies SlotRequest);
    setBusy(null);
    if (!res.ok) {
      onQuota((res.body?.remaining as QuotaRemaining | undefined) ?? null);
      return toast.show(res.message, "error");
    }
    onQuota(res.body.remaining);
    const data = res.body.data;
    if (!res.body.generationId) return toast.show("후보를 저장하지 못했어요. 다시 시도해 주세요.", "error");
    onCandidates(slot.slotId, {
      candidates: data.candidates,
      generationId: res.body.generationId,
      notApplied: data.notApplied,
      missingInfo: data.missingInfo,
    });
    setMode("view");
  }

  return (
    <div
      id={`slot-${slot.slotId}`}
      className={cn("scroll-mt-28", compact ? "py-4 first:pt-0 last:pb-0" : "rounded-2xl border border-line bg-surface p-4")}
      data-testid={`slot-${slot.slotId}`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <h4 className="mr-1 text-[15px] font-bold text-ink">{slot.label}</h4>
        {slot.adopted?.source === "owner" && <Badge tone="info">직접 고침</Badge>}
        {slot.state === "needsCheck" && <Badge tone="warning">확인 필요</Badge>}
        {slot.hidden && slot.state !== "empty" && <Badge>손님 페이지에서 숨겨져요</Badge>}
        <span className="ml-auto text-xs text-muted">{slot.maxChars}자까지</span>
      </div>

      <p className={cn("mt-2 text-[16px] leading-relaxed", current ? "text-ink" : "text-muted")}>{current || "아직 비어 있어요"}</p>

      {/* AI 후보 */}
      {candidates && (showList || aiNeedsInfo || candidates.notApplied) && (
        <div className="mt-3 space-y-2">
          {candidates.notApplied && <Notice tone="info">{candidates.notApplied}</Notice>}
          {showList && <p className="text-xs font-semibold text-muted">AI 후보</p>}
          {showList && (
            <ul className="space-y-2" aria-label="AI 후보">
              {usable.map((text) => {
                const inUse = text === current;
                return (
                  <li key={text} className={cn("flex items-start gap-3 rounded-xl border p-3", inUse ? "border-brand-300 bg-brand-50" : "border-line bg-canvas")}>
                    <p className="min-w-0 flex-1 text-[15px] leading-relaxed text-ink">{text}</p>
                    {inUse ? (
                      <Badge tone="brand" className="mt-0.5">쓰는 중</Badge>
                    ) : (
                      <Button size="md" variant="secondary" loading={busy === text} disabled={busy !== null} onClick={() => adopt(text)}>
                        이 문구로
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {aiNeedsInfo && (
            <Notice tone="warning" title="AI 가 이 칸에 쓸 정보를 찾지 못했어요">
              가게 정보를 더 넣고 다시 만들거나, 직접 써 주세요.
            </Notice>
          )}
          <MissingInfoList items={candidates.missingInfo} />
        </div>
      )}

      {/* 직접 고치기 */}
      {mode === "edit" && (
        <div className="mt-3 space-y-2">
          <label htmlFor={`edit-${slot.slotId}`} className="sr-only">
            {slot.label} 직접 고치기
          </label>
          <Textarea
            id={`edit-${slot.slotId}`}
            rows={slot.maxChars > 40 ? 3 : 2}
            value={draft}
            invalid={tooLong}
            onChange={(e) => setDraft(e.target.value.replace(/[\r\n]+/g, " "))}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("mr-auto text-sm", tooLong ? "font-semibold text-red-600" : "text-muted")} aria-live="polite">
              {draftLength} / {slot.maxChars}자
            </span>
            {current && (
              <Button size="md" variant="ghost" disabled={busy !== null} onClick={() => saveDraft("")}>
                비우기
              </Button>
            )}
            <Button size="md" variant="secondary" disabled={busy !== null} onClick={() => setMode("view")}>
              취소
            </Button>
            <Button size="md" loading={busy === "save"} disabled={tooLong || !draft.trim() || busy !== null} onClick={() => saveDraft(draft)}>
              저장
            </Button>
          </div>
        </div>
      )}

      {/* 이 칸 다시 만들기 */}
      {mode === "regen" && (
        <div className="mt-3 space-y-2">
          <label htmlFor={`req-${slot.slotId}`} className="text-sm font-semibold text-ink">
            원하는 느낌이 있으면 적어 주세요 (선택)
          </label>
          <Input
            id={`req-${slot.slotId}`}
            value={request}
            maxLength={200}
            placeholder="예: 더 짧게, 더 따뜻하게"
            onChange={(e) => setRequest(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button size="md" variant="secondary" disabled={busy !== null} onClick={() => setMode("view")}>
              취소
            </Button>
            <Button size="md" loading={busy === "regen"} disabled={busy !== null} onClick={regenerate}>
              다시 만들기
            </Button>
          </div>
        </div>
      )}

      {mode === "view" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="md"
            variant="secondary"
            onClick={() => {
              setDraft(current);
              setMode("edit");
            }}
          >
            직접 고치기
          </Button>
          <Button size="md" variant="ghost" onClick={() => setMode("regen")}>
            이 칸 다시 만들기
          </Button>
        </div>
      )}
    </div>
  );
}
