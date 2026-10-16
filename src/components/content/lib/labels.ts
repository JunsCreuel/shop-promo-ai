import type { EventBenefitType, PostKind, PostStatus } from "@/lib/types";

/** 화면에 보이는 이름들 */

export const BENEFIT_TYPE_LABELS: Record<EventBenefitType, string> = {
  discount: "할인",
  gift: "증정",
  extraCare: "추가 관리",
  companion: "동반 혜택",
  revisitReward: "재방문 혜택",
  referral: "지인 소개",
  package: "정액권·관리권",
  offPeak: "한가한 시간대 혜택",
  other: "기타",
};

export const SENTIMENT_LABELS: Record<"positive" | "mixed" | "negative", string> = {
  positive: "만족 리뷰",
  mixed: "만족과 아쉬움이 섞인 리뷰",
  negative: "불만 리뷰",
};

export const POST_STATUS_LABELS: Record<PostStatus, string> = {
  draft: "초안",
  approved: "확인 완료",
  posted: "올렸어요",
  archived: "보관",
};

export const POST_KIND_SHORT_LABELS: Record<PostKind, string> = {
  instagram: "인스타그램",
  placeIntro: "플레이스 소개글",
  placeNews: "플레이스 소식",
  reviewReply: "리뷰 답글",
  eventIdeas: "이벤트 제안",
};

export const NOTICE_KIND_OPTIONS = ["휴무", "영업시간 변경", "기타"] as const;

/** P6 원장님 방향 빠른 선택 (engine-prompts.md P6 owner_request 예시) */
export const EVENT_DIRECTION_PRESETS = ["신규 손님", "재방문", "평일 낮 채우기", "지인 소개", "선물용"] as const;

/** 한글 마지막 글자에 받침이 있는지 (조사 고르기) */
function hasBatchim(word: string): boolean {
  const code = word.trim().slice(-1).charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  return false;
}

/** "인스타그램" → "인스타그램은", "플레이스" → "플레이스는" */
export function withTopicJosa(word: string): string {
  return `${word}${hasBatchim(word) ? "은" : "는"}`;
}

/**
 * 화면 글자 수 안내용 한도. 진짜 검사는 서버(모듈 A)가 한다.
 * 값은 src/lib/ai/service/content.ts 의 설정과 맞춘다 (플레이스 실제 화면을 확인하면 함께 바꾼다).
 */
export const DISPLAY_LIMITS = {
  placeIntro: 600,
  placeNewsTitle: 30,
  placeNewsBody: 400,
  reviewReply: 150,
  instagramHook: 25,
  imageText: 14,
} as const;
