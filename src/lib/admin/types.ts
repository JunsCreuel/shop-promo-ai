import type { P7Output, P8Output } from "@/lib/ai/types";
import type { P9Status, PlanId, PromptId, ShopStatus, SubscriptionStatus, TriggeredBy, VisitNotes, VisitTodo } from "@/lib/types";
import type { MONTHLY_PLAN_STATUSES, MONTHLY_REPORT_STATUSES } from "@/lib/types/monthly";

/**
 * 매니저 화면이 서버에서 화면(클라이언트 컴포넌트)으로 넘기는 값의 모양.
 * Firestore 문서를 통째로 넘기지 않고, 화면에 필요한 필드만 골라 담는다.
 * (결제 키, 원장님 메모 같은 값은 여기에 없다)
 */

/** 가게 목록 한 줄 (/admin) */
export interface AdminShopRow {
  id: string;
  name: string;
  slug: string | null;
  status: ShopStatus;
  plan: PlanId;
  /** 구독이 없으면(결제 전) null */
  subscriptionStatus: SubscriptionStatus | null;
  ownerName: string;
  ownerEmail: string;
  /** 마지막 방문일 "YYYY-MM-DD" */
  lastVisitDate: string | null;
  /** 다음 방문 예정일 "YYYY-MM-DD" */
  nextVisitAt: string | null;
  /** 읽지 못했으면 null (목록 전체가 깨지지 않게) */
  usage: AdminUsageSummary | null;
  /** 랜딩 공개 전 검사(P9) 상태 */
  landingP9: P9Status;
  createdAt: string;
}

/** 이번 달(한국 시간) AI 사용 요약 */
export interface AdminUsageSummary {
  yearMonth: string;
  /** 횟수에 넣은 원장님 호출 수 */
  ownerCounted: number;
  /** 횟수에 넣은 매니저 호출 수 */
  managerCounted: number;
  /** 한도를 다 쓴 기능 수 (원장님·매니저 합) */
  exhaustedFeatures: number;
  /** 이번 달 AI 원가 합계 (USD, aiUsage.costUsd) */
  costUsd: number;
  /** 이번 달 공개 전 검사(P9) 호출 실패 수 */
  p9Failures: number;
  /** 이번 달 전체 호출 수 (실패·재생성 포함) */
  totalCalls: number;
}

/** 방문 기록 한 건 (화면용) */
export interface AdminVisitView {
  id: string;
  date: string;
  notes: string;
  visitNotes: VisitNotes;
  todo: VisitTodo[];
  nextVisitAt: string | null;
  /** 남긴 매니저 이름 (모르면 "") */
  managerName: string;
  updatedAt: string;
}

/** 최근 AI 생성 한 건 (화면용, 생성 결과 본문은 넘기지 않음) */
export interface AdminGenerationView {
  id: string;
  promptId: PromptId;
  triggeredBy: TriggeredBy;
  createdAt: string;
  p9Status: P9Status | null;
  warningCount: number;
}

/** 매니저 작업 기록 한 건 (화면용) */
export interface AdminAuditView {
  id: string;
  action: string;
  managerName: string;
  at: string;
}

/** 월간 계획·리포트 (화면용) */
export interface AdminMonthlyView {
  yearMonth: string;
  visitId: string | null;
  lastMonthNotes: string;
  managerNotes: string;
  ownerNumbers: string;
  plan: P7Output | null;
  /** 지금 계획을 만든 생성 기록 id (고쳐 저장할 때 같은 계획인지 확인) */
  planGenerationId: string | null;
  planStatus: (typeof MONTHLY_PLAN_STATUSES)[number];
  report: P8Output | null;
  reportGenerationId: string | null;
  reportStatus: (typeof MONTHLY_REPORT_STATUSES)[number];
  /** 저장된 생성 기록의 서버 검사 경고 */
  planWarnings: string[];
  reportWarnings: string[];
  updatedAt: string | null;
}

/** 계획을 읽을 때 id → 이름을 찾는 표 */
export interface ShopRefNames {
  menus: Record<string, string>;
  events: Record<string, string>;
  photos: Record<string, string>;
}
