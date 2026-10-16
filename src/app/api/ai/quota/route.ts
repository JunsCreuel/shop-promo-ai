import { aiNotImplemented } from "@/lib/http";

/**
 * GET /api/ai/quota?shopId= — 이번 달 남은 생성 횟수
 * [모듈 A 가 구현] 응답 모양: src/lib/types/api.ts 의 QuotaResponse (QuotaSummary)
 * 오류도 AiResult 모양으로: catch 에서 handleAiRouteError(err), 직접 만들 때 aiErrorResponse() (src/lib/http.ts)
 */
export async function GET() {
  return aiNotImplemented("모듈 A · quota");
}
