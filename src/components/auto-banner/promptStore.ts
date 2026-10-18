import type { AutoOptions } from "./options";

/**
 * 첫 화면 입력창 → 자동 제작 화면(/create)으로 넘기는 임시 보관함.
 * 같은 탭 안에서 페이지만 바뀌므로 메모리에 두면 된다 (사진은 브라우저 안 주소라 서버로 나가지 않음).
 */
export type PromptHandoff = { text: string; photos: string[]; opt: AutoOptions; go: boolean };

let pending: PromptHandoff | null = null;

export function setPrompt(p: PromptHandoff) {
  pending = p;
}
export function peekPrompt(): PromptHandoff | null {
  return pending;
}
export function clearPrompt() {
  pending = null;
}
