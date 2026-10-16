import { NextResponse } from "next/server";
import { assertCanEditShop, requireApiUser } from "@/lib/auth";
import { assertBannerPlanActive, saveConditionsShort } from "@/lib/banner/save";
import { saveConditionsShortSchema } from "@/lib/banner/schemas";
import { handleRouteError, readJson } from "@/lib/http";

/**
 * POST /api/banner/conditions-short — 줄인 이벤트 조건 줄(P3-1 제안)을 원장님이 확인하고 저장
 *
 * 본문: { shopId, eventId, versions: { square?: "...", portrait?: "...", story?: "..." } } ("" = 지우기)
 * - 로그인 → assertCanEditShop → 구독 확인
 * - 크기별 글자 수, 원문 숫자 그대로, 제한어(중복·불가·예약 …) 빠짐 없음을 서버가 다시 검사한다.
 * - 저장 위치: shops/{shopId}.events[].conditionsShort (원장님이 조건 원문을 고치면 db 가 자동으로 지움)
 * 응답: { ok: true, conditionsShort }
 */
export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, saveConditionsShortSchema);
    const shop = await assertCanEditShop(user, body.shopId);
    await assertBannerPlanActive(user, shop);
    const conditionsShort = await saveConditionsShort(shop, body.eventId, body.versions);
    return NextResponse.json({ ok: true, conditionsShort });
  } catch (err) {
    return handleRouteError(err);
  }
}
