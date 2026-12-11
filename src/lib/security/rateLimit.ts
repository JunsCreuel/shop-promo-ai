import "server-only";
import { isUsingEmulators } from "@/lib/env";
import { db } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import { sha256Hex } from "./hash";
import { RATE_LIMITS, type RateLimitName } from "./limits";

/**
 * Firestore 로 세는 속도 제한 (서버 여러 대에서도 같이 센다).
 *
 *   const result = await rateLimit(`signup:ip:${ip}`, 5, 3600);
 *   if (!result.ok) → 429
 *
 * 또는 한 줄로: await assertRateLimit("aiPerUser", user.uid)  (넘치면 HttpError 429)
 *
 * - 열쇠(key)는 sha256 으로 바꿔 저장한다 → 이메일·IP 가 데이터베이스에 그대로 남지 않는다.
 * - 고정 창(fixed window): 첫 요청부터 windowSec 초 동안 limit 번.
 * - 문서: rateLimits/{hash} = { count, windowStart(ms), expiresAt(Date) }
 *   운영 Firestore 에서 expiresAt 필드에 TTL 정책을 켜면 오래된 문서가 자동으로 지워진다 (docs/SECURITY.md).
 * - Firestore 오류가 나면 막지 않고 통과시킨다(로그만 남김). 로그인·가입이 통째로 멈추는 것을 막기 위해서.
 */

/** 컬렉션 이름 — Foundation 에 COLLECTIONS.rateLimits 로 옮겨 달라고 요청함 */
const RATE_LIMIT_COLLECTION = "rateLimits";

export interface RateLimitResult {
  ok: boolean;
  /** 이번 창에서 남은 횟수 */
  remaining: number;
  /** 막혔을 때 몇 초 뒤에 다시 되는지 */
  retryAfterSec: number;
}

export async function rateLimit(
  key: string,
  limit: number,
  windowSec: number,
): Promise<RateLimitResult> {
  const ref = db.collection(RATE_LIMIT_COLLECTION).doc(sha256Hex(key));
  const now = Date.now();
  const windowMs = windowSec * 1000;
  try {
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists ? (snap.data() as { count?: number; windowStart?: number }) : null;
      const windowStart = typeof data?.windowStart === "number" ? data.windowStart : 0;
      const count = typeof data?.count === "number" ? data.count : 0;

      // 창이 끝났거나 처음이면 새로 센다
      if (!data || now - windowStart >= windowMs) {
        tx.set(ref, { count: 1, windowStart: now, expiresAt: new Date(now + windowMs) });
        return { ok: limit >= 1, remaining: Math.max(0, limit - 1), retryAfterSec: 0 };
      }
      const retryAfterSec = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
      if (count >= limit) {
        return { ok: false, remaining: 0, retryAfterSec };
      }
      tx.update(ref, { count: count + 1 });
      return { ok: true, remaining: Math.max(0, limit - count - 1), retryAfterSec: 0 };
    });
  } catch (err) {
    // 열쇠 원문은 로그에 남기지 않는다 (이메일·IP 가 들어 있을 수 있음)
    console.warn("[rateLimit] 확인 실패 — 이번 요청은 통과", (err as Error)?.message);
    return { ok: true, remaining: limit, retryAfterSec: 0 };
  }
}

/** 속도 제한에 걸렸을 때 던지는 오류 (HTTP 429) */
export class RateLimitError extends HttpError {
  constructor(public readonly retryAfterSec: number) {
    // ApiErrorCode 에 "rate_limited" 가 생기면 바꾼다 (Foundation 에 요청함)
    super(429, "quota_exceeded", "시도가 너무 많아요. 잠시 후 다시 해 주세요.");
    this.name = "RateLimitError";
  }
}

/**
 * 이름 붙은 제한(RATE_LIMITS)으로 확인하고, 넘치면 RateLimitError(429) 를 던진다.
 * 예: await assertRateLimit("aiPerUser", user.uid)
 */
export async function assertRateLimit(name: RateLimitName, subject: string): Promise<void> {
  const { limit, windowSec } = RATE_LIMITS[name];
  const result = await rateLimit(`${name}:${subject}`, effectiveLimit(name, limit), windowSec);
  if (!result.ok) throw new RateLimitError(result.retryAfterSec);
}

/**
 * 에뮬레이터(내 컴퓨터·테스트)에서는 IP 로 세는 제한을 50배로 늘린다.
 * 화면 테스트가 모두 127.0.0.1 에서 여러 번 로그인하기 때문이다. RATE_LIMIT_STRICT=true 면 그대로.
 */
function effectiveLimit(name: RateLimitName, limit: number): number {
  const ipBased = name.endsWith("PerIp");
  if (ipBased && isUsingEmulators() && process.env.RATE_LIMIT_STRICT !== "true") return limit * 50;
  return limit;
}
