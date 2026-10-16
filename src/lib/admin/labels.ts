import type { BannerType, P9Status, PromptId, SubscriptionStatus, TriggeredBy } from "@/lib/types";
import type { InstagramTopic } from "@/lib/ai/types";

/**
 * 매니저 화면에 보이는 한국어 이름표 (순수, 화면에서 import).
 */

export const PROMPT_LABELS: Record<PromptId, string> = {
  P1: "랜딩 전체 생성",
  P2: "칸 다시 생성",
  P3: "배너 문구",
  "P3-1": "이벤트 조건 줄이기",
  P4: "인스타그램 게시물",
  "P5.intro": "플레이스 소개글",
  "P5.news": "플레이스 소식",
  P6: "이벤트 제안",
  P7: "월간 계획",
  P8: "월간 리포트",
  P9: "공개 전 검사",
  P10: "리뷰 답글",
};

export const TRIGGERED_BY_LABELS: Record<TriggeredBy, string> = {
  owner: "원장님",
  manager: "매니저",
  system: "자동",
};

export const P9_STATUS_LABELS: Record<P9Status, string> = {
  none: "검사 전",
  pass: "통과",
  warn: "확인 필요",
  block: "공개 막힘",
  failed: "검사 실패",
};

export const INSTAGRAM_TOPIC_LABELS: Record<InstagramTopic, string> = {
  eventPromo: "이벤트 홍보",
  menuSpotlight: "메뉴 소개",
  spaceIntro: "공간 소개",
  seasonalTip: "계절 관리 팁",
  notice: "공지",
};

export const POST_FORMAT_LABELS: Record<"feed" | "carousel" | "reels", string> = {
  feed: "피드",
  carousel: "여러 장",
  reels: "릴스",
};

export const DOER_LABELS: Record<"manager" | "owner", string> = {
  manager: "매니저가 올림",
  owner: "원장님이 직접",
};

export const BANNER_TYPE_LABELS: Record<BannerType, string> = {
  event: "이벤트 배너",
  menuBoard: "메뉴판 배너",
  notice: "공지 배너",
};

export const NEWS_TOPIC_LABELS: Record<"event" | "notice", string> = {
  event: "이벤트 소식",
  notice: "공지 소식",
};

export const PLAN_STATUS_LABELS: Record<"none" | "draft" | "confirmed", string> = {
  none: "아직 없음",
  draft: "초안",
  confirmed: "확정",
};

export const REPORT_STATUS_LABELS: Record<"none" | "draft" | "confirmed" | "sent", string> = {
  none: "아직 없음",
  draft: "초안",
  confirmed: "확인 완료 · 보내기 전",
  sent: "보냄",
};

/** 구독 상태 필터·표시용 (구독 문서가 없으면 "none") */
export type SubscriptionFilterValue = SubscriptionStatus | "none";
export const SUBSCRIPTION_NONE_LABEL = "결제 전";

/** 방문 메모 칸 이름 (engine-prompts.md "프리미엄 사후관리 · 진행 순서 1") */
export const VISIT_NOTE_FIELDS = [
  { key: "atmosphere", label: "가게 분위기", placeholder: "예: 따뜻한 조명, 조용한 음악" },
  { key: "signature", label: "시그니처", placeholder: "예: 바디 밸런스 관리" },
  { key: "ownerConcerns", label: "원장님 고민", placeholder: "예: 평일 낮 시간이 비는 편" },
  { key: "monthSchedule", label: "이번 달 휴무·행사·바쁜 시기", placeholder: "예: 11월 마지막 주 월요일 휴무 (적은 그대로 공지에 쓰여요)" },
  { key: "placeCheck", label: "플레이스 점검 결과", placeholder: "예: 대표 사진이 오래됨, 메뉴 가격 최신화 필요" },
  { key: "instagramCheck", label: "인스타그램 점검 결과", placeholder: "예: 프로필 링크 없음" },
  { key: "other", label: "그 밖의 메모", placeholder: "" },
] as const;

/** 매니저 작업 기록(adminAudit) 이름표 */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  "memo.update": "매니저 메모 수정",
  "visit.create": "방문 기록 추가",
  "visit.update": "방문 기록 수정",
  "visit.delete": "방문 기록 삭제",
  "monthly.notes": "월간 메모 저장",
  "monthly.plan.adopt": "월간 계획 저장",
  "monthly.plan.save": "월간 계획 수정",
  "monthly.plan.confirm": "월간 계획 확정",
  "monthly.report.adopt": "월간 리포트 저장",
  "monthly.report.save": "월간 리포트 수정",
  "monthly.report.confirm": "월간 리포트 확인",
  "monthly.report.sent": "월간 리포트 보냄 표시",
  "subscription.manualActivate": "구독 수동 활성화",
};

/** AI 원가(USD) 표시. 예: 0.1234 → "$0.12", 0.004 → "$0.004" */
export function formatUsd(value: number): string {
  if (value === 0) return "$0";
  if (value < 0.01) return `$${value.toFixed(3)}`;
  return `$${value.toFixed(2)}`;
}
