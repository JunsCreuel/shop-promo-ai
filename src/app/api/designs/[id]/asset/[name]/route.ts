import { bucket } from "@/lib/firebase/admin";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError } from "@/lib/http";
import { assetPath, getDesign } from "@/lib/designs/designs";

/** GET /api/designs/{id}/asset/{name} — 저장한 디자인의 사진 (주인만) */
export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string; name: string }> },
) {
  try {
    const user = await requireApiUser();
    const { id, name } = await ctx.params;
    await getDesign(user, id);
    if (!/^[a-f0-9]{16}(\.hq)?\.(jpg|png|webp)$/.test(name))
      return new Response("not found", { status: 404 });
    const file = bucket.file(assetPath(user.uid, id, name));
    const [buf] = await file.download().catch(() => [null] as const);
    if (!buf) return new Response("not found", { status: 404 });
    const type = name.endsWith(".png")
      ? "image/png"
      : name.endsWith(".webp")
        ? "image/webp"
        : "image/jpeg";
    return new Response(new Uint8Array(buf), {
      headers: { "content-type": type, "cache-control": "private, max-age=31536000, immutable" },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
