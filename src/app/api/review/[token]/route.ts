import { NextResponse } from "next/server";
import { handleRouteError, readJson } from "@/lib/http";
import { answerSchema } from "@/lib/reviews/review";
import { answerReview } from "@/lib/reviews/store";
import { RateLimitError, rateLimit } from "@/lib/security/rateLimit";

/** POST /api/review/{token} — 링크를 받은 사장님의 답: { do: "ok" } 확정 · { do: "ask", id, at, text } 수정 요청 */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const answer = await readJson(request, answerSchema);
    const limit = await rateLimit(`review:${token}`, 60, 60 * 60);
    if (!limit.ok) throw new RateLimitError(limit.retryAfterSec);
    return NextResponse.json({ ok: true, ...(await answerReview(token, answer)) });
  } catch (err) {
    return handleRouteError(err);
  }
}
