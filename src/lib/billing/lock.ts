import "server-only";
import { getShop } from "@/lib/db";
import { revalidateShopPages } from "@/lib/revalidate";
import { acquireBillingLock, releaseBillingLock } from "./accountStore";
import { billingLog } from "./log";

/**
 * 한 가게의 결제 일(결제·해지·요금제 변경)을 한 번에 하나만 하게 잠근다.
 * 예약 작업이 두 번 동시에 돌거나, 원장님이 결제 중에 해지를 눌러도 꼬이지 않게.
 */
export async function withBillingLock<T>(
  shopId: string,
  now: Date,
  work: () => Promise<T>,
): Promise<{ busy: true } | { busy: false; value: T }> {
  const token = await acquireBillingLock(shopId, now);
  if (!token) return { busy: true };
  try {
    return { busy: false, value: await work() };
  } finally {
    await releaseBillingLock(shopId, token).catch((err: unknown) => {
      // 못 풀어도 LOCK_TTL_SECONDS 뒤에 저절로 풀린다
      billingLog("warn", "lock.release_failed", { shopId, detail: err instanceof Error ? err.name : "unknown" });
    });
  }
}

/** 구독 상태가 바뀌어 손님 페이지가 달라질 때 (실패해도 결제 일은 계속한다. 페이지는 5분 안에 저절로 새로 그려짐) */
export async function refreshShopPages(shopId: string): Promise<void> {
  try {
    const shop = await getShop(shopId);
    if (shop) revalidateShopPages(shop);
  } catch {
    // Next.js 요청 밖(스크립트)에서는 revalidatePath 가 안 될 수 있다
  }
}
