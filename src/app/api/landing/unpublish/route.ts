import { NextResponse } from "next/server";
import { updateShop } from "@/lib/db";
import { handleRouteError } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { readEditRequest } from "@/lib/templates/api";
import { unpublishRequestSchema } from "@/lib/templates/requests";

/**
 * POST /api/landing/unpublish — 가게 페이지를 비공개로 (손님에게는 "준비 중" 안내가 보임)
 * 요청: { shopId }
 * 응답: { ok: true }
 */
export async function POST(request: Request) {
  try {
    const { shop } = await readEditRequest(request, unpublishRequestSchema);
    const updated = await updateShop(shop.id, { status: "draft" });
    revalidateShopPages(updated);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
