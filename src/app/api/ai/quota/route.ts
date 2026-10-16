import { notImplemented } from "@/lib/http";

/**
 * GET /api/ai/quota?shopId= — 이번 달 남은 생성 횟수
 * [모듈 A 가 구현] 응답 모양: src/lib/types/api.ts 의 QuotaResponse (QuotaSummary)
 */
export async function GET() {
  return notImplemented("모듈 A · quota");
}
