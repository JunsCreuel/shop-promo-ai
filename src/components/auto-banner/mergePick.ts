import { MERGE_BG_LOOKS, type CustomerLook } from "./fullEngine";

/**
 * 두 시안 합치기 고르기 (P-024 2026-11-29 대표 "왼쪽 배경 · 오른쪽 글자가 마음에 들 때 합칠 수 있게").
 * 시안마다 칩 둘 "배경 이걸로" · "글자 이걸로". 서로 다른 두 시안에서 하나씩 고르면 합치기, 한쪽만 고르면 "다른 시안" 그리기에 그 취향을 같이 보낸다.
 * 고르기 규칙은 이 파일 한 곳 (화면은 결과만 읽음).
 */
export type MergeRole = "bg" | "text";
export type MergePick = { bg: number | null; text: number | null };
export const NO_PICK: MergePick = { bg: null, text: null };

/** 배경으로 쓸 수 있는 시안 = 서버가 받는 바탕 디자인 (docs/agents/round1/P-024-merge.md 1장, 글자가 박힌 컬러 바탕은 옛 글까지 복사해서 뺌) */
export function canBeBg(look: CustomerLook): boolean {
  return MERGE_BG_LOOKS.has(look);
}

/** 칩 하나 누르기: 같은 칩이면 끔. 같은 시안에 둘 다는 안 되므로 그 시안의 다른 쪽은 비운다 */
export function toggleRole(p: MergePick, role: MergeRole, i: number): MergePick {
  if (p[role] === i) return { ...p, [role]: null };
  const other: MergeRole = role === "bg" ? "text" : "bg";
  return { ...p, [role]: i, ...(p[other] === i ? { [other]: null } : {}) };
}

/** 서로 다른 두 시안에서 배경 · 글자를 하나씩 골랐으면 그 둘 */
export function mergePair(p: MergePick): { bg: number; text: number } | null {
  return p.bg !== null && p.text !== null && p.bg !== p.text ? { bg: p.bg, text: p.text } : null;
}

/** 한쪽만 골랐으면 그 취향 ("다른 시안" 그리기에 같이 보냄) */
export function tasteOf(p: MergePick): { slot: number; keep: MergeRole } | null {
  if (p.bg !== null && p.text === null) return { slot: p.bg, keep: "bg" };
  if (p.text !== null && p.bg === null) return { slot: p.text, keep: "text" };
  return null;
}

/** 칸이 바뀌어 고른 시안이 더는 완성 칸이 아니면 그 고르기를 비운다 (다시 그리는 중 · 떨어진 칸) */
export function keepDone(p: MergePick, done: (i: number) => boolean): MergePick {
  return {
    bg: p.bg !== null && done(p.bg) ? p.bg : null,
    text: p.text !== null && done(p.text) ? p.text : null,
  };
}
