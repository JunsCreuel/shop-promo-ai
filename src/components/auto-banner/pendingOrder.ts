import type { FullJob } from "./FullResults";

/**
 * 3단계 주문 이어서 하기 (P-008 R2 2026-11-25 팀장 결정): 차감은 2단계 "만들기"에서 그대로 하되, 사진 고르기·"이 글로 만들까요?"에서
 * 새로고침하거나 나갔다 오면 쓴 횟수를 잃었다 → 3단계에 들어온 주문(쿠폰 포함)을 이 기기 보관함(localStorage)에 계정별로 두고,
 * 쿠폰 기한 안에 /create 로 오면 3단계부터 다시 연다. 사진 먼저 사진은 서버가 쿠폰에 저장해 두어 다시 그리지 않는다(/api/auto/photos resumed).
 * 그리기를 시작하거나 새 주문을 만들면 지운다. 서버로는 보내지 않는다.
 */
export type PendingOrder = { v: 1; owner: string; until: number; job: FullJob; photos: boolean };

const KEY = "promo:pending-order";
/** 사장님 사진(data URL)이 이보다 크면 두지 않는다 (보관함 한도 약 5MB) */
const MAX_CHARS = 2_000_000;

function store(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function savePendingOrder(owner: string, job: FullJob, photos: boolean): void {
  if (!owner || !job.ticket || !job.ticketUntil) return;
  if ((job.photo?.length ?? 0) > MAX_CHARS) return;
  try {
    store()?.setItem(
      KEY,
      JSON.stringify({ v: 1, owner, until: job.ticketUntil, job, photos } satisfies PendingOrder),
    );
  } catch {
    // 보관함이 꽉 찼거나 막혀 있으면 두지 않는다 (예전처럼)
  }
}

export function readPendingOrder(owner: string, now = Date.now()): PendingOrder | null {
  try {
    const raw = store()?.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<PendingOrder>;
    if (p.v !== 1 || !p.job?.ticket || typeof p.until !== "number" || p.until <= now) {
      clearPendingOrder();
      return null;
    }
    if (p.owner !== owner) return null;
    return { v: 1, owner, until: p.until, job: p.job, photos: Boolean(p.photos) };
  } catch {
    return null;
  }
}

export function clearPendingOrder(): void {
  try {
    store()?.removeItem(KEY);
  } catch {
    // 막혀 있으면 그대로
  }
}
