import { NextResponse } from "next/server";
import { z } from "zod";
import { assertCanEditShop, requireApiUser } from "@/lib/auth/guards";
import { setShopSlug, SlugTakenError } from "@/lib/db";
import { handleRouteError, readJson } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { fieldErrorResponse, validationErrorResponse } from "@/lib/shop/apiResponses";
import { cleanText } from "@/lib/shop/sanitize";
import { setSlugSchema, shopIdSchema } from "@/lib/shop/schemas";
import { availableSuggestions, checkSlug } from "@/lib/shop/slugService";

/**
 * GET /api/shop/slug?slug=&name=&neighborhood=&shopId= — 가게 주소를 쓸 수 있는지 + 추천 주소
 *   응답: { ok: true, check: { slug, available, message } | null, suggestions: string[] }
 *   - shopId 를 주면 그 가게가 이미 쓰는 주소는 "쓸 수 있음"으로 본다 (그 가게를 고칠 수 있는 사람만).
 *
 * PUT /api/shop/slug — 가게 주소 정하기·바꾸기
 *   body: { shopId, slug }   응답: { ok: true, slug }
 *   - 이미 쓰는 주소면 409 (fieldErrors.slug). 예전 주소는 풀어 주고, 예전·새 주소 페이지를 다시 그린다.
 */

const querySchema = z.object({
  slug: z.string().max(80).optional(),
  name: z.string().max(200).optional(),
  neighborhood: z.string().max(80).optional(),
  shopId: shopIdSchema.optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const parsed = querySchema.safeParse(params);
    if (!parsed.success) return validationErrorResponse(parsed.error);
    const { slug, name, neighborhood, shopId } = parsed.data;

    // 다른 가게 id 를 넣어 "내 주소"처럼 확인하지 못하게 권한을 본다.
    const myShopId = shopId ? (await assertCanEditShop(user, shopId)).id : undefined;

    const check = slug ? await checkSlug(cleanText(slug).toLowerCase(), myShopId) : null;
    const suggestions = name ? await availableSuggestions({ name: cleanText(name), neighborhood: cleanText(neighborhood ?? "") }, myShopId) : [];
    return NextResponse.json({ ok: true, check, suggestions });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, z.unknown());
    const parsed = setSlugSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const shop = await assertCanEditShop(user, parsed.data.shopId);
    const oldSlug = shop.slug;
    const slug = parsed.data.slug;
    if (slug !== oldSlug) {
      try {
        await setShopSlug(shop.id, slug);
      } catch (err) {
        if (err instanceof SlugTakenError) {
          return fieldErrorResponse(409, "conflict", "slug", "이미 다른 가게가 쓰고 있는 주소예요. 다른 주소를 골라 주세요.");
        }
        throw err;
      }
      revalidateShopPages({ slug }, oldSlug);
    }
    return NextResponse.json({ ok: true, slug });
  } catch (err) {
    return handleRouteError(err);
  }
}
