/**
 * "손님에게 실제로 보일 문구"를 고르는 규칙 (순수 함수).
 * 기준: engine-prompts.md P1 "서버에서 확인할 것" 의 공개 규칙
 *
 * - 장점 카드·FAQ: 짝(group) 중 하나라도 "(확인 필요)"이거나 비어 있으면 그 짝을 숨긴다.
 * - 추천 대상: "(확인 필요)"이거나 빈 칸만 숨긴다.
 * - 남은 장점 카드·추천 대상이 2개 미만이면 그 블록 전체를, 남은 FAQ 가 2쌍 미만이면 FAQ 블록을 숨긴다.
 * - 그 밖의 칸(첫 화면, 메뉴·이벤트 소개, 오시는 길, 마무리)이 "(확인 필요)"면 공개를 막는다 (공개 화면에서도 숨김).
 *
 * 공개 페이지(/s/[slug]), 미리보기, 공개 전 검사(P9)에 넘길 문구 목록이 모두 이 결과를 쓴다.
 */
import type { AdoptedText, CopySource } from "@/lib/types";
import type { LandingSlotBlock, LandingSlotDef } from "./slots";
import { cleanSingleLine, isNeedsCheck } from "./text";

/** 블록을 보여 주려면 남아 있어야 하는 최소 개수 (장점 카드·추천 대상·FAQ) */
export const MIN_VISIBLE_ITEMS = 2;

/** "(확인 필요)"여도 공개를 막지 않고 숨기기만 하는 블록 */
export const HIDEABLE_BLOCKS: readonly LandingSlotBlock[] = ["benefits", "recommend", "faq"];

export type SlotState = "ok" | "empty" | "needsCheck";

export interface PublicCopyItem {
  /** P9 의 path (= slotId) */
  path: string;
  text: string;
  source: CopySource;
  /** 그 칸을 마지막으로 저장한 시각 (공개 전 검사 뒤에 바뀌었는지 볼 때 씀) */
  updatedAt: string;
}

export interface PublishBlocker {
  slotId: string;
  label: string;
  block: LandingSlotBlock;
}

export interface PublicCopy {
  /** 손님에게 보일 칸만 (slotId → 문구) */
  texts: Record<string, string>;
  /** P9 에 넘길 목록 (화면 순서) */
  items: PublicCopyItem[];
  /** 공개를 막는 칸 ("(확인 필요)"가 남은 숨길 수 없는 칸) */
  blockers: PublishBlocker[];
  /** 통째로 숨겨진 블록 */
  hiddenBlocks: LandingSlotBlock[];
  /** 칸마다 상태 (편집 화면에서 "손님 페이지에서 숨겨져요" 표시에 씀) */
  states: Record<string, SlotState>;
  /** 공개 화면에서 숨겨지는 칸 (짝 때문에, 블록이 모자라서, 확인 필요라서) */
  hiddenSlotIds: string[];
}

function stateOf(adopted: AdoptedText | undefined): SlotState {
  const text = adopted ? cleanSingleLine(adopted.text) : "";
  if (!text) return "empty";
  if (isNeedsCheck(text)) return "needsCheck";
  return "ok";
}

/** 칸을 묶음 단위로 나눈다. group 이 있으면 같은 group 끼리, 없으면 칸 하나가 한 묶음. */
function unitsOf(slots: LandingSlotDef[]): LandingSlotDef[][] {
  const units: LandingSlotDef[][] = [];
  const byGroup = new Map<string, LandingSlotDef[]>();
  for (const slot of slots) {
    if (!slot.group) {
      units.push([slot]);
      continue;
    }
    const existing = byGroup.get(slot.group);
    if (existing) existing.push(slot);
    else {
      const unit = [slot];
      byGroup.set(slot.group, unit);
      units.push(unit);
    }
  }
  return units;
}

export function resolvePublicCopy(
  slotDefs: LandingSlotDef[],
  adopted: Record<string, AdoptedText>,
): PublicCopy {
  const states: Record<string, SlotState> = {};
  for (const slot of slotDefs) states[slot.slotId] = stateOf(adopted[slot.slotId]);

  const visible = new Set<string>();
  const blockers: PublishBlocker[] = [];
  const hiddenBlocks: LandingSlotBlock[] = [];

  const blocks = [...new Set(slotDefs.map((s) => s.block))];
  for (const block of blocks) {
    const slotsInBlock = slotDefs.filter((s) => s.block === block);

    if (HIDEABLE_BLOCKS.includes(block)) {
      // 묶음(짝) 안의 칸이 모두 ok 인 묶음만 남긴다
      const okUnits = unitsOf(slotsInBlock).filter((unit) =>
        unit.every((s) => states[s.slotId] === "ok"),
      );
      if (okUnits.length < MIN_VISIBLE_ITEMS) {
        hiddenBlocks.push(block);
        continue;
      }
      for (const unit of okUnits) for (const s of unit) visible.add(s.slotId);
      continue;
    }

    for (const slot of slotsInBlock) {
      const state = states[slot.slotId];
      if (state === "ok") visible.add(slot.slotId);
      if (state === "needsCheck") blockers.push({ slotId: slot.slotId, label: slot.label, block });
    }
  }

  const texts: Record<string, string> = {};
  const items: PublicCopyItem[] = [];
  for (const slot of slotDefs) {
    const entry = adopted[slot.slotId];
    if (!entry || !visible.has(slot.slotId)) continue;
    const text = cleanSingleLine(entry.text);
    texts[slot.slotId] = text;
    items.push({ path: slot.slotId, text, source: entry.source, updatedAt: entry.updatedAt });
  }

  const hiddenSlotIds = slotDefs
    .filter((s) => states[s.slotId] !== "empty" && !visible.has(s.slotId))
    .map((s) => s.slotId);

  return { texts, items, blockers, hiddenBlocks, states, hiddenSlotIds };
}
