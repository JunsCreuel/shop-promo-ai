/**
 * 같은 요청은 한 번만 (2026-11-19 보안 점검 2번 "결제·크레딧 중복"):
 * 만들기 요청이 두 번 오면(두 번 누름·느린 연결의 재전송) 크레딧이 두 번 빠졌다. 서버에 같은 요청을 한 번만 처리하는 장치가 없었음.
 * → 화면이 만들기마다 요청 키를 보내고, 서버는 (사람, 키)를 한 번만 처리한다.
 *   첫 요청: claim "new" → 일 → finish(결과 저장) / 실패면 release
 *   같은 키 두 번째: 처리 중이면 waitOnce 로 첫 결과를 기다려 그대로 돌려줌(다시 차감 안 함), 끝났으면 저장된 결과
 * 저장은 Firestore requestOnce/{uid}_{key} (화면에서 직접 못 읽고 못 씀, firestore.rules 전체 닫힘). 시험은 memoryOnceStore.
 */
export type OnceDoc = { state: "pending" | "done"; at: number; response?: unknown };

export interface OnceStore {
  /** 없거나 오래된 문서면 pending 으로 만들고 null, 아니면 지금 문서 (한 번에, 동시 요청에도 하나만 null) */
  claim(id: string, now: number): Promise<OnceDoc | null>;
  get(id: string): Promise<OnceDoc | null>;
  finish(id: string, response: unknown, now: number): Promise<void>;
  release(id: string): Promise<void>;
}

/** 처리 중으로 이만큼 멈춰 있으면 서버가 죽은 것으로 보고 새 요청으로 받는다 (분석 최대 약 1분 + 여유) */
export const PENDING_MS = 3 * 60 * 1000;
/** 끝난 결과를 같은 키에 돌려주는 시간 */
export const KEEP_MS = 30 * 60 * 1000;

export function isStale(doc: OnceDoc, now: number): boolean {
  return doc.state === "pending" ? now - doc.at > PENDING_MS : now - doc.at > KEEP_MS;
}

const idOf = (uid: string, key: string) => `${uid}_${key}`;
/** 화면이 보내는 요청 키 모양 (randomUUID) */
export const REQUEST_KEY = /^[A-Za-z0-9-]{16,64}$/;

export type Claim = { state: "new" } | { state: "pending" } | { state: "done"; response: unknown };

export async function claimOnce(
  store: OnceStore,
  uid: string,
  key: string,
  now = Date.now(),
): Promise<Claim> {
  const prev = await store.claim(idOf(uid, key), now);
  if (!prev) return { state: "new" };
  if (prev.state === "done") return { state: "done", response: prev.response };
  return { state: "pending" };
}

export function finishOnce(
  store: OnceStore,
  uid: string,
  key: string,
  response: unknown,
  now = Date.now(),
): Promise<void> {
  return store.finish(idOf(uid, key), response, now);
}

export function releaseOnce(store: OnceStore, uid: string, key: string): Promise<void> {
  return store.release(idOf(uid, key));
}

/** 처리 중인 같은 요청이 끝나기를 기다린다. 끝나면 그 결과, 실패로 풀리거나 너무 오래 걸리면 null */
export async function waitOnce(
  store: OnceStore,
  uid: string,
  key: string,
  o: { everyMs?: number; maxMs?: number } = {},
): Promise<unknown | null> {
  const every = o.everyMs ?? 1500;
  const until = Date.now() + (o.maxMs ?? 90_000);
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, every));
    const doc = await store.get(idOf(uid, key));
    if (!doc) return null;
    if (doc.state === "done") return doc.response ?? null;
  }
  return null;
}

/** 시험용 (서버 메모리) */
export function memoryOnceStore(): OnceStore {
  const m = new Map<string, OnceDoc>();
  return {
    async claim(id, now) {
      const cur = m.get(id);
      if (cur && !isStale(cur, now)) return cur;
      m.set(id, { state: "pending", at: now });
      return null;
    },
    async get(id) {
      return m.get(id) ?? null;
    },
    async finish(id, response, now) {
      m.set(id, { state: "done", at: now, response });
    },
    async release(id) {
      m.delete(id);
    },
  };
}
