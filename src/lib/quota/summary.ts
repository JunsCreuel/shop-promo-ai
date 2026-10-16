import "server-only";
import type { Shop } from "@/lib/types";
import type { QuotaSummary } from "@/lib/types/api";

/**
 * [계약 · 모듈 A 가 구현] 이 가게의 이번 달 남은 생성 횟수.
 *
 * 대시보드 상단의 "남은 횟수" 자리(DashboardShell)와 GET /api/ai/quota 가 이 함수를 쓴다.
 * 아직 구현 전이면 null 을 돌려주고, 화면은 "준비 중"으로 보여 준다.
 *
 * 구현 메모: aiUsage 에서 countedToQuota=true 인 문서를 한국 시간 월 단위로 센다
 * (lib/db/aiUsage.ts 의 countAiUsage, lib/utils/time.ts 의 kstMonthRange, config/plans.ts 의 한도).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function getQuotaSummary(shop: Shop): Promise<QuotaSummary | null> {
  return null; // TODO: module A
}
