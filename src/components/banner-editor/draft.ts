import type { BannerSize, Layer } from "./templates";

/**
 * 자동 제작(/create)에서 고른 시안을 편집기(/banner)로 넘기는 임시 보관함.
 * 같은 탭 안에서 페이지만 바뀌므로(새로고침 없음) 메모리에 두면 충분하다.
 * 사진은 브라우저 안 주소(blob:)라 서버로 나가지 않는다. 새로고침하면 사라진다.
 */
/** designId·title 이 있으면 편집기가 그 내 디자인에 이어서 저장한다 */
export type BannerDraft = { size: BannerSize; background: string; layers: Layer[]; designId?: string | null; title?: string };

let pending: BannerDraft | null = null;

export function setDraft(d: BannerDraft) {
  pending = d;
}

/** 꺼내 보기만 한다 (React 개발 모드에서 초기값이 두 번 계산돼도 같은 값이 나오게) */
export function peekDraft(): BannerDraft | null {
  return pending;
}

export function clearDraft() {
  pending = null;
}
