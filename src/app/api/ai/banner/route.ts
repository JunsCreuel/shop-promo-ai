import { aiNotImplemented } from "@/lib/http";

/**
 * POST /api/ai/banner — P3 + P3-1
 * [모듈 A 가 구현] 요청·응답 모양: src/lib/types/api.ts
 * 오류도 AiResult 모양으로: catch 에서 handleAiRouteError(err), 직접 만들 때 aiErrorResponse() (src/lib/http.ts)
 */
export async function POST() {
  return aiNotImplemented("모듈 A · P3 + P3-1");
}
