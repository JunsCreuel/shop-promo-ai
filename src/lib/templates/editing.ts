/**
 * 문구 저장 전에 하는 검사 (순수 함수). /api/landing/* 이 쓴다.
 */
import type { LandingSlotDef } from "./slots";
import { cleanSingleLine, graphemeLength } from "./text";

export type TextCheck = { ok: true; text: string } | { ok: false; message: string };

/** 칸 문구 다듬기 + 글자 수 확인. 빈 문구는 "비우기"로 본다(ok, text ""). */
export function checkSlotText(slot: Pick<LandingSlotDef, "label" | "maxChars">, raw: string): TextCheck {
  const text = cleanSingleLine(raw);
  const length = graphemeLength(text);
  if (length > slot.maxChars) {
    return { ok: false, message: `'${slot.label}' 칸은 ${slot.maxChars}자까지 쓸 수 있어요. (지금 ${length}자)` };
  }
  return { ok: true, text };
}

/** 칸 id 로 칸 설정 찾기 (이 가게에서 지금 쓰는 칸만) */
export function findSlot(slotDefs: LandingSlotDef[], slotId: string): LandingSlotDef | null {
  return slotDefs.find((s) => s.slotId === slotId) ?? null;
}

/** AI 후보와 같은 문구인지 (앞뒤 공백·제어 문자 차이는 같은 것으로 봄) */
export function isSameCopy(a: string, b: string): boolean {
  return cleanSingleLine(a) === cleanSingleLine(b);
}
