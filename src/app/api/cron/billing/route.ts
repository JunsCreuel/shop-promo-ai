import { notImplemented } from "@/lib/http";

/**
 * GET /api/cron/billing — 매일 한 번 도는 정기결제 작업
 * [모듈 F 가 구현] Authorization: Bearer {CRON_SECRET} 확인 필수
 */
export async function GET() {
  return notImplemented("모듈 F · 정기결제 예약 작업");
}
