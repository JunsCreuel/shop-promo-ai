import { NextResponse } from "next/server";
import { assertCanEditShop, requireApiUser } from "@/lib/auth";
import { assertBannerPlanActive, saveBannerCopy } from "@/lib/banner/save";
import { saveBannerCopySchema } from "@/lib/banner/schemas";
import { handleRouteError, readJson } from "@/lib/http";

/**
 * POST /api/banner/copy — 채택한 배너 문구 저장 (shops/{shopId}/content/banners)
 *
 * 본문: SaveBannerCopyRequest (src/lib/banner/schemas.ts)
 *   { shopId, bannerType, targetId?, photoId, notice?, sizes: { square: { title: { text, generationId? } } } }
 * - 로그인 → 이 가게를 고칠 수 있는지(assertCanEditShop: 주인, 또는 프리미엄 가게의 매니저) → 구독 확인
 * - 칸·글자 수는 크기별로 다시 검사하고, "AI 후보"인지는 서버가 생성 기록을 보고 정한다.
 * 응답: { ok: true, entry: ClientBannerEntry }
 */
export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, saveBannerCopySchema);
    const shop = await assertCanEditShop(user, body.shopId);
    await assertBannerPlanActive(user, shop);
    const entry = await saveBannerCopy(shop, body);
    return NextResponse.json({ ok: true, entry });
  } catch (err) {
    return handleRouteError(err);
  }
}
