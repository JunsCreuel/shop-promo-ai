/**
 * 첫 화면 예시 띠에 올리는 결과물 종류 (2026-11-17 범위 재확정: 홍보물 5개). 화면·서버가 같이 쓴다.
 * 관리자가 다운로드한 결과물 그림을 올릴 때 고르는 이름표이고, 카드 아래에 그대로 보인다.
 */
export const SHOWCASE_LABELS = ["X배너", "현수막", "포스터", "전단지", "카드뉴스", "SNS 배너"] as const;
export type ShowcaseLabel = (typeof SHOWCASE_LABELS)[number];

/** 올리기 전에 브라우저가 줄이는 긴 변 (px). 서버가 다시 카드 크기로 줄인다 */
export const UPLOAD_LONG_SIDE = 1600;

/** 가로가 이보다 길면(가로÷세로) 가로형 카드 (현수막) */
export const WIDE_RATIO = 1.6;

/** 카드 모양: 세로형은 높이를 맞추고, 가로형은 너비를 맞춘다 (그림을 자르지 않음) */
export function cardShape(w: number, h: number): "tall" | "wide" {
  return w > 0 && h > 0 && w / h > WIDE_RATIO ? "wide" : "tall";
}

/** 카드 아래 한 줄: "X배너 · 피부·에스테틱" (업종이 없으면 종류만) */
export function cardCaption(label: string, industry: string): string {
  return [label, industry].filter(Boolean).join(" · ");
}
