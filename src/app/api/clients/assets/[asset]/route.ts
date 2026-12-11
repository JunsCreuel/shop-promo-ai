import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError } from "@/lib/http";
import { assetPicture } from "@/lib/clients/assets";

/** GET /api/clients/assets/{asset}?client= — 관리 가게 자료 그림 (관리자만) */
export async function GET(request: Request, { params }: { params: Promise<{ asset: string }> }) {
  try {
    await requireApiUser("manager");
    const { asset } = await params;
    const client = new URL(request.url).searchParams.get("client") ?? "";
    const pic = await assetPicture(client, asset);
    if (!pic) throw new HttpError(404, "not_found", "그림을 찾을 수 없어요.");
    return new NextResponse(new Uint8Array(pic.buf), {
      headers: { "content-type": pic.type, "cache-control": "private, max-age=86400" },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
