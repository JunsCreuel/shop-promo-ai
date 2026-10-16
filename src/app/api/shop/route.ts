import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { fieldErrorResponse, validationErrorResponse } from "@/lib/shop/apiResponses";
import { createOwnerShop, SlugUnavailableError } from "@/lib/shop/createShop";
import { createShopSchema } from "@/lib/shop/schemas";

/**
 * POST /api/shop — 원장님의 첫 가게 만들기
 *   body: { name, category, region: { city, district, neighborhood }, slug }
 *   응답: { ok: true, shopId, slug, slugSaved }
 *     slugSaved=false: 가게는 만들었지만 그 사이에 주소를 다른 가게가 가져감 → 화면에서 주소만 다시 고름
 *   - 원장님만 (매니저는 가게를 만들지 않음). 이미 가게가 있으면 409.
 *   - ownerUid 는 로그인한 사람으로 서버가 정한다 (요청 값을 믿지 않음).
 */
export async function POST(request: Request) {
  try {
    const user = await requireApiUser("owner");
    const body = await readJson(request, z.unknown());
    const parsed = createShopSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    try {
      const { shop, slugSaved } = await createOwnerShop(user, parsed.data);
      revalidateShopPages(shop);
      return NextResponse.json({ ok: true, shopId: shop.id, slug: slugSaved ? shop.slug : null, slugSaved });
    } catch (err) {
      if (err instanceof SlugUnavailableError) {
        return fieldErrorResponse(409, "conflict", "slug", err.message);
      }
      throw err;
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
