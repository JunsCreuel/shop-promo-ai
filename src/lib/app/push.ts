import "server-only";
import { dropPush, pushTargets } from "./device";
import { goneTokens, pushBody, pushOpen } from "./pushText";

const SEND = "https://exp.host/--/api/v2/push/send";

/**
 * 가게에 이어진 휴대폰들에 알림을 보낸다 (Expo 푸시). 담당자 답 · 새 시안처럼 사장님이 앱을 닫고 있을 때 알아야 하는 것만.
 * 실패해도 대화 저장은 그대로 (알림은 덤) — 기다리지 않고 기록만 남김.
 */
export async function notifyShop(
  clientId: string,
  text: string,
  data: Record<string, string> = { tab: "talk" },
): Promise<void> {
  try {
    if (!pushOpen(new Date())) return;
    const targets = await pushTargets(clientId);
    if (!targets.length) return;
    const res = await fetch(SEND, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(
        targets.map((t) => ({
          to: t.push,
          title: "PROMO 매니저",
          body: pushBody(text),
          sound: "default",
          data,
        })),
      ),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.warn("[push] 보내기 실패", res.status);
      return;
    }
    const json = (await res.json().catch(() => null)) as {
      data?: Array<{ status?: string; details?: { error?: string } }>;
    } | null;
    const gone = goneTokens(json?.data ?? [])
      .map((i) => targets[i]?.id)
      .filter((id): id is string => Boolean(id));
    if (gone.length) await dropPush(gone);
  } catch (err) {
    console.warn("[push] 보내기 실패", err instanceof Error ? err.message : err);
  }
}
