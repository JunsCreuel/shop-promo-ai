import { NextResponse } from "next/server";
import { assertCanEditShop, requireApiUser } from "@/lib/auth/guards";
import { updateShop } from "@/lib/db";
import { handleRouteError, readJson } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { validationErrorResponse } from "@/lib/shop/apiResponses";
import { toShopEditorData } from "@/lib/shop/editorData";
import { SECTION_SCHEMAS, sectionRequestSchema, type SectionData, type ShopSection } from "@/lib/shop/schemas";
import { buildSectionPatch } from "@/lib/shop/sectionPatch";

/**
 * PATCH /api/shop/section — 가게 정보 한 구역 저장
 *   body: { shopId, section: "basic"|"menus"|"events"|"photos"|"booking"|"copy"|"memo", data }
 *   응답: { ok: true, shop: ShopEditorData }  (저장 후 정리된 값. 화면은 이 값으로 다시 그린다)
 *
 * - 원장님은 자기 가게만, 매니저는 "대신 수정하기"가 되는 프리미엄 가게만 (assertCanEditShop).
 * - data 는 구역별 zod 스키마로 검사한다. 스키마에 없는 키(plan, ownerUid, managerUid, slug, status ...)는 버려진다.
 * - 저장 뒤 손님 페이지(/s/[slug])를 새로 그린다.
 */
export async function PATCH(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, sectionRequestSchema);
    const shop = await assertCanEditShop(user, body.shopId);

    const section: ShopSection = body.section;
    const parsed = SECTION_SCHEMAS[section].safeParse(body.data);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const patch = buildSectionPatch(shop, section, parsed.data as SectionData[typeof section]);
    const updated = await updateShop(shop.id, patch);
    revalidateShopPages(updated);
    return NextResponse.json({ ok: true, shop: toShopEditorData(updated) });
  } catch (err) {
    return handleRouteError(err);
  }
}
