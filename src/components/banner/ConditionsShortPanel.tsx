"use client";

import { useState } from "react";
import { Badge, Button, Notice, Textarea, useToast } from "@/components/ui";
import type { P3_1Output } from "@/lib/ai/types";
import type { ClientEvent } from "@/lib/banner/clientData";
import { checkConditionsShort } from "@/lib/banner/schemas";
import { BANNER_SIZES, BANNER_SIZE_SHORT_LABELS, CONDITION_LINE_MAX_CHARS, conditionsTooLong, type BannerSize } from "@/lib/banner/spec";
import { graphemeLength } from "@/lib/banner/text";
import { AiFailureNotice, type AiFailure } from "./AiFailureNotice";
import { requestBannerCopy, saveConditionsShort } from "./api";

/**
 * 이벤트 조건 줄 (P3-1).
 * 조건 원문이 배너 크기별 조건 줄 글자 수보다 길면, 줄인 문장을 제안받아 원장님이 확인하고 저장한다.
 * 저장한 문장은 문구가 아니라 가게 데이터(events[].conditionsShort)라서, 조건 원문을 고치면 자동으로 지워진다.
 */
export function ConditionsShortPanel({
  shopId,
  event,
  canGenerate,
  proposal,
  onProposal,
  onSaved,
}: {
  shopId: string;
  event: ClientEvent;
  canGenerate: boolean;
  /** "문구 만들기" 때 같이 온 제안 (없으면 null) */
  proposal: P3_1Output | null;
  onProposal: (proposal: P3_1Output | null) => void;
  onSaved: (conditionsShort: Partial<Record<BannerSize, string>>) => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<AiFailure | null>(null);
  const [drafts, setDrafts] = useState<Partial<Record<BannerSize, string>>>({});
  const [error, setError] = useState<string | null>(null);

  const longSizes = BANNER_SIZES.filter((size) => conditionsTooLong(event.conditionsLength, size));
  if (!event.conditions || longSizes.length === 0) return null;
  const missing = longSizes.filter((size) => !event.conditionsShort[size]);

  // 제안 받은 크기 중 "조건을 다 남긴" 것만 저장할 수 있다
  const versions = (proposal?.versions ?? []).filter((v) => longSizes.includes(v.size));
  const textFor = (size: BannerSize) => drafts[size] ?? versions.find((v) => v.size === size)?.text ?? "";

  async function askProposal() {
    setBusy(true);
    setFailure(null);
    const res = await requestBannerCopy({ shopId, bannerType: "event", eventId: event.id, mode: "shortenConditions" });
    setBusy(false);
    if (!res.ok) {
      setFailure(res);
      return;
    }
    setDrafts({});
    onProposal(res.data.conditionsShortProposal);
  }

  async function save() {
    setError(null);
    const toSave: Partial<Record<BannerSize, string>> = {};
    for (const v of versions) {
      if (!v.keptAllConditions) continue;
      const checked = checkConditionsShort(event.conditions, textFor(v.size), v.size);
      if (!checked.ok) {
        setError(checked.message);
        return;
      }
      toSave[v.size] = checked.text;
    }
    if (Object.keys(toSave).length === 0) {
      setError("저장할 수 있는 문장이 없어요.");
      return;
    }
    setBusy(true);
    const res = await saveConditionsShort({ shopId, eventId: event.id, versions: toSave });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onSaved(res.conditionsShort);
    onProposal(null);
    toast.show("줄인 조건을 저장했어요", "success");
  }

  async function reset(size: BannerSize) {
    setBusy(true);
    const res = await saveConditionsShort({ shopId, eventId: event.id, versions: { [size]: "" } });
    setBusy(false);
    if (res.ok) onSaved(res.conditionsShort);
    else setError(res.message);
  }

  return (
    <div className="space-y-3 rounded-xl border border-line bg-subtle p-4">
      <div>
        <p className="text-[15px] font-semibold">조건 줄 확인</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          조건 원문({event.conditionsLength}자)이 일부 크기의 조건 줄보다 길어요. 그대로 두면 글씨가 작아져요. 숫자와 조건은 빼지 않고 짧게 줄인 문장을 쓸 수 있어요.
        </p>
      </div>
      <ul className="space-y-1.5 text-sm">
        {longSizes.map((size) => (
          <li key={size} className="flex flex-wrap items-center gap-2">
            <span className="w-16 shrink-0 font-semibold">{BANNER_SIZE_SHORT_LABELS[size]}</span>
            <span className="text-muted">{CONDITION_LINE_MAX_CHARS[size]}자까지</span>
            {event.conditionsShort[size] ? (
              <>
                <Badge tone="success">줄인 문장 사용 중</Badge>
                <span className="min-w-0 break-words">“{event.conditionsShort[size]}”</span>
                <button type="button" className="text-sm font-semibold text-brand-700 underline" onClick={() => reset(size)} disabled={busy}>
                  원문으로 되돌리기
                </button>
              </>
            ) : (
              <Badge tone="warning">원문이 길어요</Badge>
            )}
          </li>
        ))}
      </ul>

      {missing.length > 0 && versions.length === 0 && (
        <Button variant="secondary" onClick={askProposal} loading={busy} disabled={!canGenerate} block>
          조건 줄 줄이기 제안 받기
        </Button>
      )}
      {failure && <AiFailureNotice failure={failure} />}

      {versions.length > 0 && (
        <div className="space-y-3">
          {versions.map((v) => {
            const text = textFor(v.size);
            const max = CONDITION_LINE_MAX_CHARS[v.size];
            const id = `cond-short-${v.size}`;
            return (
              <div key={v.size} className="space-y-1.5">
                <label htmlFor={id} className="flex justify-between text-sm font-semibold">
                  <span>{BANNER_SIZE_SHORT_LABELS[v.size]} 조건 줄</span>
                  <span className={graphemeLength(text) > max ? "text-red-600" : "text-muted"}>
                    {graphemeLength(text)}/{max}
                  </span>
                </label>
                {v.keptAllConditions ? (
                  <Textarea id={id} rows={2} value={text} maxLength={max + 20} onChange={(e) => setDrafts((d) => ({ ...d, [v.size]: e.target.value }))} />
                ) : (
                  <Notice tone="warning">
                    조건을 모두 넣으면 {max}자를 넘어서 저장하지 않았어요. 가게 정보에서 조건을 짧게 고치거나 스토리 크기를 써 주세요.
                  </Notice>
                )}
                {v.droppedParts.length > 0 && <p className="text-sm text-muted">바뀐 표현: {v.droppedParts.join(", ")}</p>}
              </div>
            );
          })}
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={save} loading={busy}>
              확인했어요, 저장하기
            </Button>
            <Button variant="ghost" onClick={() => onProposal(null)} disabled={busy}>
              닫기
            </Button>
          </div>
        </div>
      )}
      {error && versions.length === 0 && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
