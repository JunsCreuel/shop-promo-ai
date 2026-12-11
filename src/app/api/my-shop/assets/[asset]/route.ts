import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError } from "@/lib/http";
import { assetPicture } from "@/lib/clients/assets";
import { clientOfOwner } from "@/lib/clients/store";

/** GET — 내 가게 사진 · 로고 그림 (그 가게 사장님 계정만) */
export async function GET(_request: Request, { params }: { params: Promise<{ asset: string }> }) {
  try {
    const user = await requireApiUser();
    const shop = await clientOfOwner(user.uid);
    const { asset } = await params;
    const pic = shop ? await assetPicture(shop.id, asset) : null;
    if (!pic) throw new HttpError(404, "not_found", "그림을 찾을 수 없어요.");
    return new NextResponse(new Uint8Array(pic.buf), {
      headers: { "content-type": pic.type, "cache-control": "private, max-age=86400" },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
