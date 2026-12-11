import { NextResponse } from "next/server";
import { HttpError, handleRouteError } from "@/lib/http";
import { appCaller } from "@/lib/app/device";
import { assetPicture } from "@/lib/clients/assets";

/** GET /api/app/photos/{asset} — 사장님이 보낸 사진 (그 가게 기기 열쇠로만) */
export async function GET(request: Request, { params }: { params: Promise<{ asset: string }> }) {
  try {
    const { client } = await appCaller(request);
    const pic = await assetPicture(client.id, (await params).asset);
    if (!pic) throw new HttpError(404, "not_found", "사진을 찾을 수 없어요.");
    return new NextResponse(new Uint8Array(pic.buf), {
      headers: { "content-type": pic.type, "cache-control": "private, max-age=86400" },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
