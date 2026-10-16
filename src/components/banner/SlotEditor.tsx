"use client";

import { useId, useState } from "react";
import { Button, Input, Notice, Select } from "@/components/ui";
import { BANNER_SIZES, BANNER_SIZE_SHORT_LABELS, type BannerSize, type BannerSlotDef } from "@/lib/banner/spec";
import { cleanLine, graphemeLength } from "@/lib/banner/text";
import type { BannerType, NoticeInput } from "@/lib/types";
import type { QuotaRemaining } from "@/lib/ai/types";
import { cn } from "@/lib/utils/cn";
import { AiFailureNotice, type AiFailure } from "./AiFailureNotice";
import { requestSlotCandidates } from "./api";
import { applyGroup, draftText, isGroupSelected, setDraftText, type CandidateGroup, type Draft } from "./draft";

/**
 * 글 칸 하나 (예: 제목).
 * - AI 후보 묶음: 같은 순번은 세 크기에 같은 메시지 → 하나를 고르면 세 크기에 같이 들어간다.
 * - 크기별 입력 칸: 원장님이 직접 고칠 수 있다 (글자 수 표시).
 * - "이 칸 다시 만들기": 크기 하나만 AI 로 다시 (P2, 생성 횟수 1회).
 */
export function SlotEditor({
  def,
  draft,
  onChange,
  groups,
  generationId,
  ai,
}: {
  def: BannerSlotDef;
  draft: Draft;
  onChange: (draft: Draft) => void;
  /** 마지막 "문구 만들기"의 후보 묶음 (없으면 빈 배열) */
  groups: CandidateGroup[];
  generationId: string | null;
  ai: {
    canGenerate: boolean;
    shopId: string;
    bannerType: BannerType;
    eventId?: string;
    notice?: NoticeInput | null;
    onQuota: (remaining: QuotaRemaining | null) => void;
  };
}) {
  const baseId = useId();
  const [regenOpen, setRegenOpen] = useState(false);

  return (
    <fieldset className="space-y-3 rounded-xl border border-line p-4">
      <legend className="px-1 text-[15px] font-bold">{def.label}</legend>

      {groups.length > 0 && (
        <div role="radiogroup" aria-label={`${def.label} 후보`} className="space-y-2">
          <p className="text-sm text-muted">후보를 고르면 세 크기에 같은 문구가 들어가요.</p>
          {groups.map((group, i) => {
            const selected = isGroupSelected(draft, def.slotId, group);
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange(applyGroup(draft, def.slotId, group, generationId))}
                className={cn(
                  "flex w-full min-h-11 items-start gap-3 rounded-xl border px-3 py-2.5 text-left",
                  selected ? "border-brand-600 bg-brand-50" : "border-line bg-surface hover:bg-subtle",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                    selected ? "border-brand-600" : "border-line",
                  )}
                >
                  {selected && <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-[15px] font-semibold">{group.square ?? group.portrait ?? group.story}</span>
                  {BANNER_SIZES.some((size) => group[size] && group[size] !== (group.square ?? group.portrait ?? group.story)) && (
                    <span className="mt-0.5 block break-words text-sm text-muted">
                      {BANNER_SIZES.filter((size) => group[size])
                        .map((size) => `${BANNER_SIZE_SHORT_LABELS[size]}: ${group[size]}`)
                        .join(" · ")}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-2.5">
        {BANNER_SIZES.map((size) => {
          const id = `${baseId}-${size}`;
          const text = draftText(draft, size, def.slotId);
          const length = graphemeLength(cleanLine(text));
          const max = def.maxChars[size];
          return (
            <div key={size} className="sm:flex sm:items-center sm:gap-2">
              <div className="mb-1 flex items-baseline justify-between sm:mb-0 sm:contents">
                <label htmlFor={id} className="text-sm font-semibold text-muted sm:w-14 sm:shrink-0">
                  {BANNER_SIZE_SHORT_LABELS[size]}
                </label>
                <span
                  className={cn(
                    "text-sm tabular-nums sm:order-last sm:w-12 sm:shrink-0 sm:text-right",
                    length > max ? "font-semibold text-red-600" : "text-muted",
                  )}
                >
                  {length}/{max}
                </span>
              </div>
              <Input
                id={id}
                value={text}
                invalid={length > max}
                maxLength={max + 20}
                placeholder="비우면 다른 크기 문구를 써요"
                onChange={(e) => onChange(setDraftText(draft, size, def.slotId, { text: e.target.value, generationId: null }))}
                className="sm:min-w-0 sm:flex-1"
              />
            </div>
          );
        })}
      </div>

      {ai.canGenerate && (
        <div>
          {regenOpen ? (
            <SlotRegenerate def={def} draft={draft} onChange={onChange} ai={ai} onClose={() => setRegenOpen(false)} />
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setRegenOpen(true)}>
              이 칸 다시 만들기
            </Button>
          )}
        </div>
      )}
    </fieldset>
  );
}

function SlotRegenerate({
  def,
  draft,
  onChange,
  ai,
  onClose,
}: {
  def: BannerSlotDef;
  draft: Draft;
  onChange: (draft: Draft) => void;
  ai: { shopId: string; bannerType: BannerType; eventId?: string; notice?: NoticeInput | null; onQuota: (r: QuotaRemaining | null) => void };
  onClose: () => void;
}) {
  const baseId = useId();
  const [size, setSize] = useState<BannerSize>("square");
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<AiFailure | null>(null);
  const [result, setResult] = useState<{ candidates: string[]; notApplied: string; generationId: string | null; size: BannerSize } | null>(null);

  async function run() {
    setBusy(true);
    setFailure(null);
    const res = await requestSlotCandidates({
      shopId: ai.shopId,
      surface: "banner",
      slotId: def.slotId,
      bannerType: ai.bannerType,
      size,
      targetId: ai.bannerType === "event" ? ai.eventId : undefined,
      notice: ai.bannerType === "notice" ? (ai.notice ?? undefined) : undefined,
      currentText: draftText(draft, size, def.slotId),
      ownerRequest: request.trim() || undefined,
    });
    setBusy(false);
    ai.onQuota(res.remaining);
    if (!res.ok) {
      setFailure(res);
      return;
    }
    // 배너 칸에는 "(확인 필요)"가 오면 안 된다 (서버가 지우지만 한 번 더)
    const candidates = res.data.candidates.filter((c) => !c.includes("(확인 필요)"));
    setResult({ candidates, notApplied: res.data.notApplied, generationId: res.generationId, size });
  }

  return (
    <div className="space-y-3 rounded-xl bg-subtle p-3">
      <div className="grid gap-2 sm:grid-cols-[8rem_1fr]">
        <Select
          aria-label="다시 만들 크기"
          value={size}
          onChange={(e) => setSize(e.target.value as BannerSize)}
          options={BANNER_SIZES.map((s) => ({ value: s, label: `${BANNER_SIZE_SHORT_LABELS[s]} (${def.maxChars[s]}자)` }))}
        />
        <Input
          id={`${baseId}-request`}
          aria-label="원하는 느낌 (선택)"
          placeholder="원하는 느낌 (선택) 예: 더 짧게, 더 차분하게"
          value={request}
          maxLength={200}
          onChange={(e) => setRequest(e.target.value)}
        />
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={run} loading={busy}>
          다시 만들기
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose} disabled={busy}>
          닫기
        </Button>
      </div>
      {failure && <AiFailureNotice failure={failure} />}
      {result && (
        <div className="space-y-2">
          {result.notApplied && <Notice tone="info">{result.notApplied}</Notice>}
          {result.candidates.length === 0 && <p className="text-sm text-muted">쓸 수 있는 후보가 없어요. 직접 써 주세요.</p>}
          {result.candidates.map((text, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onChange(setDraftText(draft, result.size, def.slotId, { text, generationId: result.generationId }))}
              className={cn(
                "block w-full min-h-11 rounded-xl border px-3 py-2.5 text-left text-[15px]",
                draftText(draft, result.size, def.slotId) === text ? "border-brand-600 bg-brand-50 font-semibold" : "border-line bg-surface hover:bg-line/40",
              )}
            >
              <span className="mr-2 text-sm text-muted">{BANNER_SIZE_SHORT_LABELS[result.size]}</span>
              {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
