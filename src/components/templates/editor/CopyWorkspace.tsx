"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { QuotaRemaining } from "@/lib/ai/types";
import type { LandingRequest, LandingResponse } from "@/lib/types/api";
import type { AdoptRequest } from "@/lib/templates/requests";
import type { LandingSlotBlock } from "@/lib/templates/slots";
import { isNeedsCheck } from "@/lib/templates/text";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { postJson } from "./api";
import { MissingInfoList } from "./MissingInfoList";
import { QuotaLine } from "./QuotaLine";
import { SlotGroup } from "./SlotGroup";
import { BLOCK_HELP, BLOCK_LABELS, type Actor, type CandidateSet, type EditorSlot, type P1Info } from "./types";
import { useQuota } from "./useQuota";

const BLOCK_ORDER: LandingSlotBlock[] = ["hero", "benefits", "recommend", "menu", "event", "faq", "location", "closing"];

/**
 * 문구 만들기: "AI로 문구 만들기"(P1) → 칸마다 후보 고르기, 칸 다시 만들기(P2), 직접 고치기.
 * 남은 횟수는 GET /api/ai/quota 로 보여 주고, AI 응답의 remaining 으로 바로 고친다.
 */
export function CopyWorkspace({
  shopId,
  actor,
  templateId,
  slots,
  initialCandidates,
  initialP1,
}: {
  shopId: string;
  actor: Actor;
  /** P1 에 넘길 템플릿 id */
  templateId: string;
  slots: EditorSlot[];
  initialCandidates: Record<string, CandidateSet>;
  initialP1: P1Info | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const { quota, updateQuota } = useQuota(shopId, actor);
  const [candidates, setCandidates] = useState<Record<string, CandidateSet>>(initialCandidates);
  const [p1, setP1] = useState<P1Info | null>(initialP1);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<{ message: string; missingInfo: string[] } | null>(null);
  const [fillOpen, setFillOpen] = useState(false);
  const [filling, setFilling] = useState(false);

  const adoptedCount = slots.filter((s) => s.adopted).length;
  const onQuota = (remaining: QuotaRemaining | null) => updateQuota(remaining);
  const refresh = () => router.refresh();

  async function generateAll() {
    setGenerating(true);
    setError(null);
    const res = await postJson<Extract<LandingResponse, { ok: true }>>("/api/ai/landing", { shopId, templateId } satisfies LandingRequest);
    setGenerating(false);
    if (!res.ok) {
      updateQuota((res.body?.remaining as QuotaRemaining | undefined) ?? null);
      const missing = Array.isArray(res.body?.missingInfo) ? (res.body.missingInfo as string[]) : [];
      setError({ message: res.message, missingInfo: missing });
      return;
    }
    updateQuota(res.body.remaining);
    const { data, generationId, warnings } = res.body;
    if (!generationId) {
      setError({ message: "만든 문구를 저장하지 못했어요. 다시 시도해 주세요.", missingInfo: [] });
      return;
    }
    const next: Record<string, CandidateSet> = { ...candidates };
    for (const s of data.slots) {
      if (s.candidates.length === 0) continue;
      const missingInfo = data.missingInfo.filter((m) => m.slotId === s.slotId).map((m) => m.needed);
      next[s.slotId] = { candidates: s.candidates, generationId, notApplied: "", missingInfo };
    }
    setCandidates(next);
    setP1({ generationId, createdAt: new Date().toISOString(), missingInfo: data.missingInfo, warnings });
    toast.show("문구 후보를 만들었어요. 칸마다 골라 주세요.", "success");
  }

  /** 직접 고친 칸은 빼고, 나머지 칸을 이번 전체 만들기의 첫 번째 후보로 채운다 */
  const fillPicks = p1
    ? slots
        .filter((s) => s.adopted?.source !== "owner")
        .flatMap((s) => {
          const set = candidates[s.slotId];
          const first = set && set.generationId === p1.generationId ? set.candidates.find((c) => !isNeedsCheck(c)) : undefined;
          // 이미 그 문구를 쓰고 있는 칸은 뺀다
          return first && first !== s.adopted?.text ? [{ slotId: s.slotId, text: first }] : [];
        })
    : [];

  async function fillAll() {
    if (!p1 || fillPicks.length === 0) return;
    setFilling(true);
    const res = await postJson("/api/landing/adopt", { shopId, generationId: p1.generationId, picks: fillPicks } satisfies AdoptRequest);
    setFilling(false);
    setFillOpen(false);
    if (!res.ok) return toast.show(res.message, "error");
    toast.show(`${fillPicks.length}개 칸을 채웠어요`, "success");
    refresh();
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[15px] leading-relaxed text-ink">
              가게 정보를 바탕으로 AI 가 칸마다 문구 후보를 만들어요. 원장님이 직접 고친 칸은 그대로 둬요.
            </p>
            <QuotaLine quota={quota} features={[{ id: "P1", label: "전체 만들기" }, { id: "P2", label: "칸 다시 만들기" }]} />
          </div>
          <Button size="lg" className="shrink-0" loading={generating} onClick={generateAll}>
            <Icon name="sparkle" className="h-5 w-5" />
            {p1 ? "AI로 문구 다시 만들기" : "AI로 문구 만들기"}
          </Button>
        </div>
        {generating && <p className="mt-3 text-sm text-muted">문구를 만드는 중이에요. 30초쯤 걸릴 수 있어요.</p>}
        {error && (
          <div className="mt-4 space-y-2">
            <Notice tone="danger">{error.message}</Notice>
            <MissingInfoList items={error.missingInfo} title="먼저 넣어 주세요" />
          </div>
        )}
        {p1 && fillPicks.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl bg-brand-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm leading-relaxed text-brand-900">
              {adoptedCount === 0 ? "고르기 번거로우시면 추천 문구로 한 번에 채울 수 있어요." : "추천 문구로 한 번에 바꿀 수도 있어요."}
            </p>
            <Button variant="secondary" className="shrink-0" onClick={() => setFillOpen(true)}>
              추천 문구로 한 번에 채우기
            </Button>
          </div>
        )}
        {p1 && p1.warnings.length > 0 && (
          <Notice tone="warning" title="확인해 주세요" className="mt-4">
            <ul className="list-disc space-y-0.5 pl-5">
              {p1.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Notice>
        )}
        {p1 && p1.missingInfo.length > 0 && (
          <div className="mt-4">
            <MissingInfoList items={p1.missingInfo.map((m) => m.needed)} />
          </div>
        )}
      </div>

      {BLOCK_ORDER.map((block) => {
        const inBlock = slots.filter((s) => s.block === block);
        if (inBlock.length === 0) return null;
        return (
          <section key={block} aria-labelledby={`block-${block}`} className="space-y-3">
            <div>
              <h3 id={`block-${block}`} className="text-[17px] font-bold text-ink">
                {BLOCK_LABELS[block]}
              </h3>
              {BLOCK_HELP[block] && <p className="mt-1 text-sm leading-relaxed text-muted">{BLOCK_HELP[block]}</p>}
            </div>
            <SlotGroup
              shopId={shopId}
              slots={inBlock}
              candidates={candidates}
              onCandidates={(slotId, set) => setCandidates((prev) => ({ ...prev, [slotId]: set }))}
              onSaved={refresh}
              onQuota={onQuota}
            />
          </section>
        );
      })}

      <Modal
        open={fillOpen}
        onClose={() => setFillOpen(false)}
        title="추천 문구로 채울까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFillOpen(false)}>
              취소
            </Button>
            <Button loading={filling} onClick={fillAll}>
              채우기
            </Button>
          </>
        }
      >
        <p className="text-[15px] leading-relaxed">
          {fillPicks.length}개 칸을 AI 의 첫 번째 후보로 채워요. 원장님이 직접 고친 칸은 바뀌지 않아요. 채운 뒤에도 칸마다 다시 고를 수 있어요.
        </p>
      </Modal>
    </div>
  );
}
