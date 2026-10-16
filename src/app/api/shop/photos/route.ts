import { NextResponse } from "next/server";
import { z } from "zod";
import { assertCanEditShop, requireApiUser } from "@/lib/auth/guards";
import { assertSameOrigin, handleRouteError, HttpError, readJson } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { readLimitedFormData, validationErrorResponse } from "@/lib/shop/apiResponses";
import { toShopEditorData } from "@/lib/shop/editorData";
import { itemIdSchema, text } from "@/lib/shop/fields";
import { PHOTO_MAX_BYTES, PHOTO_REQUEST_MAX_BYTES, SHOP_TEXT_LIMITS } from "@/lib/shop/limits";
import { addShopPhoto, removeShopPhoto } from "@/lib/shop/photoStore";
import { photoKindInputSchema, photoRoleInputSchema, shopIdSchema } from "@/lib/shop/schemas";

/**
 * POST /api/shop/photos?shopId=... — 사진 올리기 (multipart/form-data: file, kind, role, note)
 *   응답: { ok: true, photoId, shop: ShopEditorData }
 *   - shopId 는 주소에 넣는다 → 권한을 먼저 확인한 뒤에 파일을 읽는다 (권한 없는 사람의 큰 파일을 받지 않음).
 *   - 파일 종류는 이름·브라우저 값이 아니라 파일 내용(서명)으로 확인하고, 숨은 정보(EXIF·위치)를 지운다.
 *   - 크기 10MB, 장 수 20장 제한.
 *
 * DELETE /api/shop/photos — 사진 지우기   body: { shopId, photoId }   응답: { ok: true, shop }
 */

const uploadFieldsSchema = z.object({
  kind: photoKindInputSchema,
  role: photoRoleInputSchema.default("other"),
  note: text("사진 설명", SHOP_TEXT_LIMITS.photoNote),
});

const deleteSchema = z.object({ shopId: shopIdSchema, photoId: itemIdSchema });

export async function POST(request: Request) {
  try {
    // JSON 이 아닌 요청이라 readJson 대신 직접 같은 사이트인지 확인한다 (CSRF 방지).
    assertSameOrigin(request);
    const user = await requireApiUser();
    const shopIdParsed = shopIdSchema.safeParse(new URL(request.url).searchParams.get("shopId"));
    if (!shopIdParsed.success) throw new HttpError(400, "invalid_request", "가게를 확인할 수 없어요.");
    const shop = await assertCanEditShop(user, shopIdParsed.data);

    const form = await readLimitedFormData(request, PHOTO_REQUEST_MAX_BYTES);
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) throw new HttpError(400, "invalid_request", "사진 파일을 골라 주세요.");
    if (file.size > PHOTO_MAX_BYTES) throw new HttpError(413, "invalid_request", "사진 파일이 너무 커요. 10MB 이하로 올려 주세요.");

    const fields = uploadFieldsSchema.safeParse({
      kind: form.get("kind"),
      role: form.get("role") ?? undefined,
      note: form.get("note") ?? "",
    });
    if (!fields.success) return validationErrorResponse(fields.error);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const { photo, shop: updated } = await addShopPhoto(shop.id, bytes, fields.data);
    revalidateShopPages(updated);
    return NextResponse.json({ ok: true, photoId: photo.id, shop: toShopEditorData(updated) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, deleteSchema);
    const shop = await assertCanEditShop(user, body.shopId);
    const updated = await removeShopPhoto(shop.id, body.photoId);
    revalidateShopPages(updated);
    return NextResponse.json({ ok: true, shop: toShopEditorData(updated) });
  } catch (err) {
    return handleRouteError(err);
  }
}
