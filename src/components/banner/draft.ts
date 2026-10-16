/**
 * 배너 문구 "고치는 중" 상태 다루기 (순수 함수 — 화면 컴포넌트가 씀).
 * Draft = 크기 → 칸 → { 글, 고른 AI 생성 기록 id }
 */

import type { P3Output } from "@/lib/ai/types";
import type { ClientBannerEntry } from "@/lib/banner/clientData";
import type { SaveBannerCopyRequest } from "@/lib/banner/schemas";
import { BANNER_SIZES, bannerSlotDef, type BannerSize, type BannerSlotId } from "@/lib/banner/spec";
import { cleanLine, graphemeLength } from "@/lib/banner/text";

export interface SlotDraft {
  text: string;
  generationId: string | null;
}
export type Draft = Partial<Record<BannerSize, Partial<Record<BannerSlotId, SlotDraft>>>>;

/** 저장된 배너 → 고치는 중 상태 */
export function draftFromEntry(entry: ClientBannerEntry | null): Draft {
  const draft: Draft = {};
  for (const size of BANNER_SIZES) {
    for (const [slotId, slot] of Object.entries(entry?.sizes[size] ?? {})) {
      if (!slot) continue;
      draft[size] = { ...draft[size], [slotId]: { text: slot.text, generationId: slot.generationId } };
    }
  }
  return draft;
}

export function draftText(draft: Draft, size: BannerSize, slotId: BannerSlotId): string {
  return draft[size]?.[slotId]?.text ?? "";
}

export function setDraftText(draft: Draft, size: BannerSize, slotId: BannerSlotId, value: SlotDraft): Draft {
  return { ...draft, [size]: { ...draft[size], [slotId]: value } };
}

/** 저장된 것과 다른지 (앞뒤 공백·줄바꿈 차이는 같은 것으로) */
export function isDraftDirty(draft: Draft, entry: ClientBannerEntry | null, slotIds: BannerSlotId[]): boolean {
  return BANNER_SIZES.some((size) =>
    slotIds.some((slotId) => cleanLine(draftText(draft, size, slotId)) !== cleanLine(entry?.sizes[size]?.[slotId]?.text ?? "")),
  );
}

/** 글자 수를 넘은 칸 (화면에서 저장 전에 알려 줌) */
export function overLimitSlots(draft: Draft, slotIds: BannerSlotId[]): Array<{ size: BannerSize; slotId: BannerSlotId; max: number }> {
  const out: Array<{ size: BannerSize; slotId: BannerSlotId; max: number }> = [];
  for (const size of BANNER_SIZES) {
    for (const slotId of slotIds) {
      const def = bannerSlotDef(slotId);
      if (def && graphemeLength(cleanLine(draftText(draft, size, slotId))) > def.maxChars[size]) {
        out.push({ size, slotId, max: def.maxChars[size] });
      }
    }
  }
  return out;
}

/** 저장 요청의 sizes 모양으로 */
export function draftToRequestSizes(draft: Draft, slotIds: BannerSlotId[]): SaveBannerCopyRequest["sizes"] {
  const sizes: NonNullable<SaveBannerCopyRequest["sizes"]> = {};
  for (const size of BANNER_SIZES) {
    for (const slotId of slotIds) {
      const slot = draft[size]?.[slotId];
      if (!slot || cleanLine(slot.text) === "") continue;
      sizes[size] = { ...sizes[size], [slotId]: { text: slot.text, generationId: slot.generationId } };
    }
  }
  return sizes;
}

/** 한 칸의 후보 묶음: 같은 순번 = 크기만 다른 같은 메시지 (engine-prompts.md P3 공통 4번) */
export type CandidateGroup = Partial<Record<BannerSize, string>>;

export function candidateGroups(output: P3Output, slotId: BannerSlotId): CandidateGroup[] {
  const groups: CandidateGroup[] = [];
  for (const sizeOutput of output.sizes) {
    const slot = sizeOutput.slots.find((s) => s.slotId === slotId);
    slot?.candidates.forEach((text, index) => {
      groups[index] = { ...groups[index], [sizeOutput.size]: text };
    });
  }
  return groups.filter((g) => g !== undefined);
}

/** 후보 묶음 하나를 세 크기에 한 번에 넣는다 */
export function applyGroup(draft: Draft, slotId: BannerSlotId, group: CandidateGroup, generationId: string | null): Draft {
  let next = draft;
  for (const size of BANNER_SIZES) {
    const text = group[size];
    if (text !== undefined) next = setDraftText(next, size, slotId, { text, generationId });
  }
  return next;
}

/** 지금 세 크기의 글이 이 묶음과 같은지 (고른 표시용) */
export function isGroupSelected(draft: Draft, slotId: BannerSlotId, group: CandidateGroup): boolean {
  const sizes = BANNER_SIZES.filter((size) => group[size] !== undefined);
  return sizes.length > 0 && sizes.every((size) => draftText(draft, size, slotId) === group[size]);
}
