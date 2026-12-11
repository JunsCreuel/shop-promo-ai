import "server-only";
import { addMessage } from "@/lib/clients/store";
import { notifyShop } from "@/lib/app/push";

/** 알림을 울려도 되는 한국 시각 (이 밖이면 앱 대화에만 남기고 알림은 울리지 않는다) */
export const PUSH_HOURS = { from: 9, to: 21 } as const;

export function pushHour(now: Date): boolean {
  const h = (now.getUTCHours() + 9) % 24;
  return h >= PUSH_HOURS.from && h < PUSH_HOURS.to;
}

/**
 * 두뇌가 먼저 꺼낸 말을 사장님 앱 대화에 남기고 알림을 보낸다 (cron/agent-daily, PROMO_AGENT=on 일 때만).
 * 알림 실패는 삼킨다 (notifyShop).
 */
export async function deliverProactive(clientId: string, text: string, now = new Date()): Promise<{ pushed: boolean }> {
  await addMessage(clientId, "promo", text);
  if (!pushHour(now)) return { pushed: false };
  await notifyShop(clientId, text);
  return { pushed: true };
}
