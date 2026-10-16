"use client";

import { useState } from "react";
import { Button, Checkbox, FormField, Notice, Textarea, useToast } from "@/components/ui";
import type { P3Output, P3_1Output, QuotaRemaining } from "@/lib/ai/types";
import type { ClientBannerEntry, ClientPhoto } from "@/lib/banner/clientData";
import { BANNER_SIZES, BANNER_SIZE_SHORT_LABELS, bannerSlotDef, bannerSlotsFor, type BannerSlotDef, type BannerSlotId } from "@/lib/banner/spec";
import type { BannerType, NoticeInput } from "@/lib/types";
import { AiFailureNotice, type AiFailure } from "./AiFailureNotice";
import { requestBannerCopy, saveBannerCopy } from "./api";
import { applyGroup, candidateGroups, draftFromEntry, draftText, draftToRequestSizes, isDraftDirty, overLimitSlots, type Draft } from "./draft";
import { PhotoPicker } from "./PhotoPicker";
import { SlotEditor } from "./SlotEditor";

/**
 * 3단계: 문구 만들기·고르기·고치기 → 저장.
 * "문구 만들기"(P3)는 세 크기를 한 번에 만든다 (생성 횟수 1회 = 배너 1세트).
 */
export function CopyPanel({
  shopId,
  bannerType,
  targetId,
  notice,
  entry,
  photos,
  canGenerate,
  canEdit,
  quota,
  onQuota,
  onSaved,
  onConditionsProposal,
}: {
  shopId: string;
  bannerType: BannerType;
  /** event: 이벤트 id, notice: 공지 id, menuBoard: undefined */
  targetId?: string;
  /** notice 배너의 확정된 공지 */
  notice: NoticeInput | null;
  entry: ClientBannerEntry | null;
  photos: ClientPhoto[];
  canGenerate: boolean;
  canEdit: boolean;
  quota: QuotaRemaining | null;
  onQuota: (remaining: QuotaRemaining | null) => void;
  onSaved: (entry: ClientBannerEntry) => void;
  onConditionsProposal: (proposal: P3_1Output | null) => void;
}) {
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>(() => draftFromEntry(entry));
  const [photoId, setPhotoId] = useState(entry?.photoId ?? "");
  const [includeCta, setIncludeCta] = useState(() => BANNER_SIZES.some((s) => Boolean(entry?.sizes[s]?.ctaLine)));
  const [ownerRequest, setOwnerRequest] = useState("");
  const [result, setResult] = useState<{ output: P3Output; generationId: string | null } | null>(null);
  const [failure, setFailure] = useState<AiFailure | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const includeOptional = bannerType === "notice" && includeCta;
  const slotDefs = bannerSlotsFor(bannerType, "square", { includeOptional })
    .map((slot) => bannerSlotDef(slot.slotId))
    .filter((def): def is BannerSlotDef => def !== null);
  const slotIds = slotDefs.map((def) => def.slotId);
  const dirty = isDraftDirty(draft, entry, slotIds) || photoId !== (entry?.photoId ?? "");
  const tooLong = overLimitSlots(draft, slotIds);

  async function generate() {
    setGenerating(true);
    setFailure(null);
    const res = await requestBannerCopy({
      shopId,
      bannerType,
      eventId: bannerType === "event" ? targetId : undefined,
      notice: bannerType === "notice" ? (notice ?? undefined) : undefined,
      sizes: [...BANNER_SIZES],
      includeOptionalSlots: includeOptional,
      mode: "copy",
      ownerRequest: ownerRequest.trim() || undefined,
    });
    setGenerating(false);
    onQuota(res.remaining);
    if (!res.ok) {
      setFailure(res);
      return;
    }
    onConditionsProposal(res.data.conditionsShortProposal);
    const output = res.data.copy;
    if (!output) return;
    setResult({ output, generationId: res.generationId });
    // 아직 비어 있는 칸은 1번 후보로 채워 둔다 (원장님이 바꿀 수 있고, 저장해야 반영됨)
    let next = draft;
    for (const slotId of slotIds) {
      const empty = BANNER_SIZES.every((size) => !draftText(next, size, slotId).trim());
      const first = candidateGroups(output, slotId)[0];
      if (empty && first) next = applyGroup(next, slotId, first, res.generationId);
    }
    setDraft(next);
    const recommended = output.recommendedPhotoId;
    if (!photoId && recommended && photos.some((p) => p.id === recommended)) setPhotoId(recommended);
  }

  async function save() {
    setSaveError(null);
    if (tooLong.length > 0) {
      const first = tooLong[0];
      setSaveError(`${BANNER_SIZE_SHORT_LABELS[first.size]} ${bannerSlotDef(first.slotId)?.label ?? ""}은(는) ${first.max}자까지 쓸 수 있어요.`);
      return;
    }
    setSaving(true);
    const res = await saveBannerCopy({
      shopId,
      bannerType,
      targetId,
      photoId,
      sizes: draftToRequestSizes(draft, slotIds as BannerSlotId[]),
    });
    setSaving(false);
    if (!res.ok) {
      setSaveError(res.message);
      return;
    }
    onSaved(res.entry);
    toast.show("저장했어요. 미리보기에 반영됐어요.", "success");
  }

  return (
    <div className="space-y-5">
      {/* AI 로 만들기 */}
      <div className="space-y-3">
        {bannerType === "notice" && (
          <Checkbox
            label="안내 줄도 넣기 (예: 예약 일정을 미리 확인해 주세요)"
            checked={includeCta}
            onChange={(e) => setIncludeCta(e.target.checked)}
          />
        )}
        {canGenerate && (
          <FormField label="원하는 느낌 (선택)" htmlFor="banner-owner-request" help="예: 더 차분하게, 처음 오시는 분께 편하게. 가격·할인율 같은 숫자는 배너가 가게 정보에서 직접 보여 줘요.">
            <Textarea id="banner-owner-request" rows={2} maxLength={200} value={ownerRequest} onChange={(e) => setOwnerRequest(e.target.value)} />
          </FormField>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button onClick={generate} loading={generating} disabled={!canGenerate} block className="sm:w-auto">
            {result ? "문구 다시 만들기" : "문구 만들기"}
          </Button>
          {quota && (
            <span className="text-sm text-muted">
              이번 달 남은 배너 생성 {quota.remaining}/{quota.limit}회{quota.placeholder ? " (임시 한도)" : ""}
            </span>
          )}
        </div>
        {!canGenerate && <p className="text-sm text-muted">AI 문구 만들기를 쓸 수 없어요. 아래 칸에 직접 써서 저장할 수 있어요.</p>}
        {failure && <AiFailureNotice failure={failure} />}
        {result?.output.notApplied && <Notice tone="info">{result.output.notApplied}</Notice>}
      </div>

      {/* 칸별로 고르기·고치기 */}
      <div className="space-y-4">
        {slotDefs.map((def) => (
          <SlotEditor
            key={def.slotId}
            def={def}
            draft={draft}
            onChange={setDraft}
            groups={result ? candidateGroups(result.output, def.slotId) : []}
            generationId={result?.generationId ?? null}
            ai={{ canGenerate, shopId, bannerType, eventId: bannerType === "event" ? targetId : undefined, notice, onQuota }}
          />
        ))}
      </div>

      <div className="space-y-2">
        <p className="text-[15px] font-semibold">배경 사진 (선택)</p>
        <PhotoPicker photos={photos} value={photoId} recommendedId={result?.output.recommendedPhotoId ?? ""} onChange={setPhotoId} />
      </div>

      <div className="space-y-2">
        {saveError && (
          <p role="alert" className="text-sm text-red-600">
            {saveError}
          </p>
        )}
        <Button onClick={save} loading={saving} disabled={!canEdit || !dirty} block size="lg">
          {dirty ? "이 문구로 저장하기" : "저장됨"}
        </Button>
        {dirty && <p className="text-center text-sm text-muted">저장하면 아래 미리보기에 반영돼요.</p>}
      </div>
    </div>
  );
}
