import { NextResponse } from "next/server";
import { updateShop } from "@/lib/db";
import { handleRouteError } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { readEditRequest } from "@/lib/templates/api";
import { templateRequestSchema } from "@/lib/templates/requests";

/**
 * POST /api/landing/template — 템플릿 고르기
 * 요청: { shopId, templateId: "calm" | "warm" | "minimal" }
 * 응답: { ok: true, templateId }
 * 템플릿끼리 글 칸이 같아서, 바꿔도 고른 문구는 그대로 남는다.
 */
export async function POST(request: Request) {
  try {
    const { shop, body } = await readEditRequest(request, templateRequestSchema);
    const updated = await updateShop(shop.id, { templateId: body.templateId });
    revalidateShopPages(updated);
    return NextResponse.json({ ok: true, templateId: updated.templateId });
  } catch (err) {
    return handleRouteError(err);
  }
}
