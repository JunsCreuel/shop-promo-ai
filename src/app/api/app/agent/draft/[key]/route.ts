import { bucket } from "@/lib/firebase/admin";
import { HttpError, handleRouteError } from "@/lib/http";
import { appCaller } from "@/lib/app/device";
import { agentAllowed, agentMode } from "@/lib/agent/flag";
import { agentDraftFile, DRAFT_KEY } from "@/lib/agent/draftJob";

/** GET /api/app/agent/draft/{key}(?original=1) — 관리자 시험으로 만든 시안 그림 (사장님 앱으로 보내지 않은 것), original = 워터마크 없는 원본. 관리자만 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    const { key } = await params;
    const { user, client } = await appCaller(request);
    if (user.role !== "manager" || !agentAllowed(user.role, agentMode()) || !DRAFT_KEY.test(key)) throw new HttpError(404, "not_found", "그림을 찾을 수 없어요.");
    const [buf] = await bucket.file(agentDraftFile(client.id, key, new URL(request.url).searchParams.get("original") === "1")).download().catch(() => [null] as const);
    if (!buf) throw new HttpError(404, "not_found", "그림을 찾을 수 없어요.");
    return new Response(new Uint8Array(buf), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=3600" } });
  } catch (err) {
    return handleRouteError(err);
  }
}
