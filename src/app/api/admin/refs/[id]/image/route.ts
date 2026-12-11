import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError } from "@/lib/http";
import { refImage } from "@/lib/auto/refs";

/** GET /api/admin/refs/{id}/image — 레퍼런스 사진 (관리자 화면에서만 보여 줌) */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireApiUser("manager");
    const buf = await refImage((await ctx.params).id);
    if (!buf) return new Response("not found", { status: 404 });
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": "image/jpeg",
        "cache-control": "private, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
