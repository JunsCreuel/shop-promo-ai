import { bannerAiRequestStrict } from "@/lib/ai/requests";
import { engineOptionsFrom, handleEngineError } from "@/lib/ai/service/engine";
import { generateBanner } from "@/lib/ai/service/banner";
import { requireApiUser } from "@/lib/auth";
import { readJson } from "@/lib/http";

/**
 * POST /api/ai/banner — P3 배너 문구 (+ 조건이 길면 P3-1), mode: shortenConditions 면 P3-1 만
 * 요청·응답 모양: src/lib/types/api.ts (응답은 언제나 AiResult). 순서:
 *   로그인 확인 → 같은 사이트·JSON 확인과 zod 검사(readJson) → 가게 권한(assertCanAccessShop)
 *   → 요금제·구독·속도 제한·횟수(src/lib/quota/gate.ts) → AI 실행·검사·저장 (src/lib/ai/service)
 */

/** AI 호출과 자동 재생성이 길어질 수 있어 넉넉히 (초) */
export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bannerAiRequestStrict);
    return await generateBanner(user, body, engineOptionsFrom(request));
  } catch (err) {
    return handleEngineError(err);
  }
}
