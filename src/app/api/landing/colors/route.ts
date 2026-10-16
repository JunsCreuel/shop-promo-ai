import { NextResponse } from "next/server";
import { updateShop } from "@/lib/db";
import { handleRouteError } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { readEditRequest } from "@/lib/templates/api";
import { colorsRequestSchema } from "@/lib/templates/requests";

/**
 * POST /api/landing/colors — 페이지 색 바꾸기
 * 요청: { shopId, brandColors: { primary: "#RRGGBB", accent: "#RRGGBB" } | null }  (null = 템플릿 기본 색)
 * 응답: { ok: true, brandColors }
 * 글자가 잘 읽히도록 대비는 템플릿이 자동으로 맞춘다 (src/lib/templates/colors.ts).
 */
export async function POST(request: Request) {
  try {
    const { shop, body } = await readEditRequest(request, colorsRequestSchema);
    const brandColors = body.brandColors
      ? { primary: body.brandColors.primary.toUpperCase(), accent: body.brandColors.accent.toUpperCase() }
      : null;
    const updated = await updateShop(shop.id, { brandColors });
    revalidateShopPages(updated);
    return NextResponse.json({ ok: true, brandColors: updated.brandColors });
  } catch (err) {
    return handleRouteError(err);
  }
}
