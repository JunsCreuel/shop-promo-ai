import { reviewReplyRequestStrict } from "@/lib/ai/requests";
import { engineOptionsFrom, handleEngineError } from "@/lib/ai/service/engine";
import { generateReviewReply } from "@/lib/ai/service/content";
import { requireApiUser } from "@/lib/auth";
import { readJson } from "@/lib/http";

/**
 * POST /api/ai/review-reply — P10 플레이스 리뷰 답글 초안
 * 요청·응답 모양: src/lib/types/api.ts (응답은 언제나 AiResult). 순서:
 *   로그인 확인 → 같은 사이트·JSON 확인과 zod 검사(readJson) → 가게 권한(assertCanAccessShop)
 *   → 요금제·구독·속도 제한·횟수(src/lib/quota/gate.ts) → AI 실행·검사·저장 (src/lib/ai/service)
 */

/** AI 호출과 자동 재생성이 길어질 수 있어 넉넉히 (초) */
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, reviewReplyRequestStrict);
    return await generateReviewReply(user, body, engineOptionsFrom(request));
  } catch (err) {
    return handleEngineError(err);
  }
}
