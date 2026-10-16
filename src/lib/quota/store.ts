import "server-only";
import { db } from "@/lib/firebase/admin";

/**
 * 사용자별 호출 속도 제한과 "만드는 중" 잠금을 Firestore 에 둔다.
 * (서버리스에서는 요청마다 다른 서버가 받을 수 있어 메모리로는 믿을 수 없다)
 *
 * ⚠️ 원래는 src/lib/db 의 저장소 함수로 둬야 하지만, 공용(Foundation) 파일이라 모듈 A 가 고칠 수 없어
 *    여기에 두었다. 보고서의 CONTRACT_REQUESTS 에 "src/lib/db/rateLimits.ts 로 옮기기"를 적었다.
 * - aiRateLimits/{키__창 시작} : { key, count, windowStart, expireAt }  (고정 창 방식)
 * - aiLocks/{가게__기능__사람}  : { token, expiresAt, expireAt }
 * - expireAt: Firestore TTL 정책을 켜면 저절로 지워진다 (콘솔에서 설정)
 * 브라우저는 firestore.rules 로 모두 막혀 있고, 서버(Admin SDK)만 읽고 쓴다.
 */

export const RATE_LIMIT_COLLECTION = "aiRateLimits";
export const LOCK_COLLECTION = "aiLocks";

/** 문서 id 에 쓸 수 있게 (영문·숫자·_- 만) */
function safeKey(key: string): string {
  return key.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 300);
}

export interface RateLimitResult {
  allowed: boolean;
  /** 막혔을 때 다시 해도 되는 때까지 (초) */
  retryAfterSec: number;
}

/** 고정 창 속도 제한: windowMs 동안 limit 번까지 */
export async function hitRateLimit(key: string, limit: number, windowMs: number, now: number = Date.now()): Promise<RateLimitResult> {
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const ref = db.collection(RATE_LIMIT_COLLECTION).doc(`${safeKey(key)}__${windowStart}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = snap.exists ? Number(snap.data()?.count ?? 0) : 0;
    if (count >= limit) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000)) };
    }
    tx.set(ref, { key: safeKey(key), count: count + 1, windowStart, expireAt: new Date(windowStart + windowMs * 2) });
    return { allowed: true, retryAfterSec: 0 };
  });
}

/** 잠금 얻기. 이미 누가 쥐고 있고 아직 안 끝났으면 null */
export async function acquireLock(key: string, ttlMs: number, now: number = Date.now()): Promise<string | null> {
  const ref = db.collection(LOCK_COLLECTION).doc(safeKey(key));
  const token = crypto.randomUUID();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const expiresAt = snap.exists ? Number(snap.data()?.expiresAt ?? 0) : 0;
    if (snap.exists && expiresAt > now) return null;
    tx.set(ref, { token, expiresAt: now + ttlMs, expireAt: new Date(now + ttlMs * 2) });
    return token;
  });
}

/** 잠금 풀기 (내가 얻은 잠금일 때만) */
export async function releaseLock(key: string, token: string): Promise<void> {
  const ref = db.collection(LOCK_COLLECTION).doc(safeKey(key));
  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists && snap.data()?.token === token) tx.delete(ref);
    });
  } catch (err) {
    // 풀지 못해도 ttl 이 지나면 저절로 풀린다
    console.warn("[quota] 잠금을 풀지 못했어요", (err as Error).message);
  }
}
