import "server-only";
import { db } from "@/lib/firebase/admin";
import { isAiConfigured } from "@/lib/auto/analyze";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";
import { monthKey } from "@/lib/clients/plan";
import {
  addMessage,
  getPlan,
  listClients,
  listMessages,
  logWork,
  savePlan,
} from "@/lib/clients/store";
import type { Client } from "@/lib/clients/clients";
import { deviceCount } from "./device";
import { makePlan } from "./planMaker";
import { notifyShop } from "./push";
import { inNudgeHours, pickNudge } from "./nudge";

const HOUR_MS = 3600_000;
let nextCheck = 0;

/**
 * 하루 한 번 (한국 시간 오전 10시 ~ 오후 8시, 사이트에 처음 들어온 신호 때) 앱이 이어진 가게마다:
 * 이번 달 홍보 달력이 없으면 만들고(한 번 약 2~4원, 가게마다 달에 한 번), 다가온 제안을 대화 + 휴대폰 알림으로 먼저 알린다.
 * 알린 제안은 clients/{id}.nudged 에 적어 다시 알리지 않는다.
 */
export async function nudgeDaily(now = new Date()): Promise<void> {
  if (Date.now() < nextCheck || !inNudgeHours(now)) return;
  nextCheck = Date.now() + HOUR_MS;
  const k = new Date(now.getTime() + 9 * HOUR_MS).toISOString().slice(0, 10);
  if (!(await rateLimit(`nudge:${k}`, 1, 24 * 3600)).ok) return;
  const clients = await listClients();
  for (const c of clients) {
    try {
      if (!(await deviceCount(c.id))) continue;
      await nudgeShop(c, now);
    } catch (e) {
      console.warn("[nudge] 가게 하나 실패", e instanceof Error ? e.message.slice(0, 120) : "");
    }
  }
}

async function nudgeShop(c: Client, now: Date): Promise<void> {
  const month = monthKey(now);
  let plan = await getPlan(c.id, month);
  let fresh = false;
  if (
    !plan?.items.length &&
    isAiConfigured() &&
    (await rateLimit(`plan:auto:${c.id}:${month}`, 1, 40 * 24 * 3600)).ok
  ) {
    const meter = newMeter();
    try {
      const items = await withMeter(meter, async () =>
        makePlan(c, await listMessages(c.id, 30), now),
      );
      await recordCost({ role: "owner" }, "talk", meter, items.length ? "ok" : "err");
      if (items.length) {
        plan = await savePlan(c.id, month, items);
        await logWork(c.id, "plan");
        fresh = true;
      }
    } catch {
      await recordCost({ role: "owner" }, "talk", meter, "err");
    }
  }
  if (!plan?.items.length) return;
  const ref = db.collection("clients").doc(c.id);
  const snap = await ref.get();
  const nudged = (snap.get("nudged") as unknown[] | undefined)?.map(String) ?? [];
  const lastAt = String(snap.get("nudgeAt") ?? "");
  const pick = pickNudge(month, plan.items, now, nudged, fresh ? "" : lastAt);
  if (!pick) return;
  const text = fresh ? `이번 달 홍보 달력을 정리했어요. ${pick.text}` : pick.text;
  await addMessage(c.id, "promo", text, false, { offer: "brief", plan: pick.item.id });
  await notifyShop(c.id, text, { tab: "plan", plan: pick.item.id });
  await ref.set(
    {
      nudged: [...nudged.filter((x) => x.startsWith(month)), `${month}:${pick.item.id}`].slice(-20),
      nudgeAt: now.toISOString(),
    },
    { merge: true },
  );
}
