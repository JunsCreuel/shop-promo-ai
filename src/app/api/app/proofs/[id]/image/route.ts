import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError } from "@/lib/http";
import { appOpen } from "@/lib/clients/app";
import { PROOF_ID } from "@/lib/clients/proofs";
import { CLIENT_ID } from "@/lib/clients/clients";
import { proofPicture } from "@/lib/clients/store";
import { appClient } from "@/lib/app/whose";

/** GET /api/app/proofs/{id}/image(?dl=1) — 그 가게 사장님(관리자는 고른 관리 가게)만 시안 그림을 보고 받는다 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
    if (!appOpen(new Date(), user.role) || !PROOF_ID.test(id)) throw new HttpError(404, "not_found", "그림을 찾을 수 없어요.");
    // 관리자는 가게 화면에서 ?client= 로 그 가게 시안을 본다
    const asked = new URL(request.url).searchParams.get("client") ?? "";
    const clientId = user.role === "manager" && CLIENT_ID.test(asked) ? asked : (await appClient(user))?.id;
    const img = clientId ? await proofPicture(clientId, id) : null;
    if (!img) throw new HttpError(404, "not_found", "그림을 찾을 수 없어요.");
    const ext = img.type === "image/png" ? "png" : img.type === "image/webp" ? "webp" : "jpg";
    const download = new URL(request.url).searchParams.get("dl") === "1";
    return new Response(new Uint8Array(img.buf), {
      headers: {
        "content-type": img.type,
        "cache-control": "private, max-age=3600",
        ...(download ? { "content-disposition": `attachment; filename="promo-${id}.${ext}"` } : {}),
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
