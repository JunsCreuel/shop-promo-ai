import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError } from "@/lib/http";
import { PROOF_ID } from "@/lib/clients/proofs";
import { CLIENT_ID } from "@/lib/clients/clients";
import { draftOriginal, proofPicture } from "@/lib/clients/store";
import { appCaller } from "@/lib/app/device";

/**
 * GET /api/app/proofs/{id}/image(?dl=1) — 그 가게 사장님(관리자는 고른 관리 가게)만 시안 그림을 보고 받는다.
 * 기초 시안은 워터마크본이 나가고, 관리 서비스 이용 가게가 아니면 404.
 * ?client=가게&original=1 = 기초 시안 원본 (관리자 로그인만)
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!PROOF_ID.test(id)) throw new HttpError(404, "not_found", "그림을 찾을 수 없어요.");
    // 관리자는 가게 화면에서 ?client= 로 그 가게 시안을 본다 (고른 관리 가게가 아니어도)
    const query = new URL(request.url).searchParams;
    const asked = query.get("client") ?? "";
    const original = query.get("original") === "1";
    const session = asked ? await getSessionUser() : null;
    const staff = session?.role === "manager" && CLIENT_ID.test(asked);
    if (original && !staff) throw new HttpError(404, "not_found", "그림을 찾을 수 없어요.");
    let img;
    if (staff) img = original ? await draftOriginal(asked, id) : await proofPicture(asked, id, true);
    else {
      const { user, client } = await appCaller(request);
      img = await proofPicture(client.id, id, client.paid || user.role === "manager");
    }
    if (!img) throw new HttpError(404, "not_found", "그림을 찾을 수 없어요.");
    const ext = img.type === "image/png" ? "png" : img.type === "image/webp" ? "webp" : "jpg";
    const download = query.get("dl") === "1";
    return new Response(new Uint8Array(img.buf), {
      headers: {
        "content-type": img.type,
        "cache-control": "private, max-age=3600",
        ...(download ? { "content-disposition": `attachment; filename="promo-${id}${original ? "-original" : ""}.${ext}"` } : {}),
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
