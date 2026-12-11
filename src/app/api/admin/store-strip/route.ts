import { HttpError, assertSameOrigin, handleRouteError } from "@/lib/http";
import { requireApiUser } from "@/lib/auth/guards";
import { pasteStore } from "@/lib/auto/storeStrip";
import { parseStores } from "@/lib/auto/storeInfo";

/**
 * POST form { file, store, logo? } — 관리자: 본사 시안 한 장에 매장 한 곳의 정보 띠를 붙인 매장판(JPEG).
 * store = "이름 / 전화 / 주소" 한 줄. 그림 AI 를 부르지 않는다(0원). 화면이 매장마다 한 번씩 부른다 (서버 메모리 512MB 라 한 번에 한 장).
 */
const MAX_BYTES = 15 * 1024 * 1024;
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireApiUser("manager");
    const form = await request.formData().catch(() => null);
    const f = form?.get("file");
    const logo = form?.get("logo");
    const store = parseStores(String(form?.get("store") ?? ""))[0];
    if (!(f instanceof File) || !f.type.startsWith("image/") || f.size > MAX_BYTES)
      throw new HttpError(400, "invalid_request", "15MB 안의 시안 그림을 올려 주세요.");
    if (!store) throw new HttpError(400, "invalid_request", "매장 이름을 적어 주세요.");
    const logoBuf =
      logo instanceof File && logo.type.startsWith("image/") && logo.size <= MAX_BYTES
        ? Buffer.from(await logo.arrayBuffer())
        : null;
    const out = await pasteStore(Buffer.from(await f.arrayBuffer()), store, logoBuf).catch((e) => {
      console.warn("[store-strip] 실패", e instanceof Error ? e.message : "error");
      throw new HttpError(
        400,
        "invalid_request",
        "그림을 읽지 못했어요. 다른 그림으로 올려 주세요.",
      );
    });
    return new Response(new Uint8Array(out), {
      headers: { "content-type": "image/jpeg", "cache-control": "no-store" },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
