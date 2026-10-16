"use client";

import { useState } from "react";
import type { QuotaRemaining } from "@/lib/ai/types";
import type { AdoptRequest } from "@/lib/templates/requests";
import { isNeedsCheck } from "@/lib/templates/text";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { postJson } from "./api";
import { SlotCard } from "./SlotCard";
import type { CandidateSet, EditorSlot } from "./types";

interface Props {
  shopId: string;
  slots: EditorSlot[];
  candidates: Record<string, CandidateSet>;
  onCandidates: (slotId: string, set: CandidateSet) => void;
  onSaved: () => void;
  onQuota: (remaining: QuotaRemaining | null) => void;
}

/** 칸을 짝(group) 단위로 묶는다. group 이 없으면 칸 하나가 한 묶음. */
function unitsOf(slots: EditorSlot[]): EditorSlot[][] {
  const units: EditorSlot[][] = [];
  const byGroup = new Map<string, EditorSlot[]>();
  for (const slot of slots) {
    if (!slot.group) {
      units.push([slot]);
      continue;
    }
    const unit = byGroup.get(slot.group);
    if (unit) unit.push(slot);
    else {
      const created = [slot];
      byGroup.set(slot.group, created);
      units.push(created);
    }
  }
  return units;
}

/**
 * 한 블록의 칸들. 장점 카드·FAQ 처럼 짝이 있는 칸은 한 상자에 묶고,
 * 같은 "전체 만들기"에서 나온 짝 후보는 "이 짝으로 쓰기" 한 번에 고른다.
 */
export function SlotGroup(props: Props) {
  return (
    <div className="space-y-3">
      {unitsOf(props.slots).map((unit) =>
        unit.length === 1 ? (
          <SlotCard
            key={unit[0].slotId}
            shopId={props.shopId}
            slot={unit[0]}
            candidates={props.candidates[unit[0].slotId] ?? null}
            onCandidates={props.onCandidates}
            onSaved={props.onSaved}
            onQuota={props.onQuota}
          />
        ) : (
          <PairCard key={unit[0].group} unit={unit} {...props} />
        ),
      )}
    </div>
  );
}

function PairCard({ unit, ...props }: Props & { unit: EditorSlot[] }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  // 짝 칸 후보가 모두 같은 생성 기록에서 나왔으면 짝으로 보여 준다
  const sets = unit.map((s) => props.candidates[s.slotId]);
  const pairGenerationId = sets.every((set) => set && set.generationId === sets[0]?.generationId) ? sets[0]?.generationId : undefined;
  const firstTexts = sets.map((set) => set?.candidates[0] ?? "");
  const pairUsable = Boolean(pairGenerationId) && firstTexts.every((t) => t && !isNeedsCheck(t));
  const pairInUse = pairUsable && unit.every((s, i) => s.adopted?.text === firstTexts[i]);
  const hidden = unit.some((s) => s.hidden) && unit.some((s) => s.state !== "empty");
  const title = unit[0].label.replace(/\s*(제목|질문)$/, "").replace(/^(자주 묻는 질문)\s*/, "질문 ");

  async function adoptPair() {
    if (!pairGenerationId) return;
    setSaving(true);
    const res = await postJson("/api/landing/adopt", {
      shopId: props.shopId,
      generationId: pairGenerationId,
      picks: unit.map((s, i) => ({ slotId: s.slotId, text: firstTexts[i] })),
    } satisfies AdoptRequest);
    setSaving(false);
    if (!res.ok) return toast.show(res.message, "error");
    toast.show("짝 문구를 바꿨어요", "success");
    props.onSaved();
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-4" data-testid={`group-${unit[0].group}`}>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <p className="text-sm font-semibold text-muted">{title}</p>
        {hidden && <Badge>짝이 다 차야 손님 페이지에 보여요</Badge>}
      </div>

      {pairUsable && !pairInUse && (
        <div className="mb-4 rounded-xl border border-line bg-canvas p-3">
          <p className="text-xs font-semibold text-muted">AI 후보</p>
          <dl className="mt-1 space-y-1 text-[15px] leading-relaxed text-ink">
            {unit.map((s, i) => (
              <div key={s.slotId}>
                <dt className="sr-only">{s.label}</dt>
                <dd className={i === 0 ? "font-semibold" : ""}>{firstTexts[i]}</dd>
              </div>
            ))}
          </dl>
          <Button size="md" variant="secondary" className="mt-2" loading={saving} onClick={adoptPair}>
            이 짝으로 쓰기
          </Button>
        </div>
      )}

      <div className="divide-y divide-line">
        {unit.map((slot) => (
          <SlotCard
            key={slot.slotId}
            compact
            shopId={props.shopId}
            slot={slot}
            // 짝 후보로 이미 보여 준 경우에는 칸마다 다시 보여 주지 않는다 (칸 다시 만들기 결과는 보여 줌)
            candidates={pairUsable ? null : (props.candidates[slot.slotId] ?? null)}
            onCandidates={props.onCandidates}
            onSaved={props.onSaved}
            onQuota={props.onQuota}
          />
        ))}
      </div>
    </div>
  );
}
