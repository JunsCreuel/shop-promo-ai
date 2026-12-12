import "server-only";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import type { SessionUser } from "@/lib/types/user";
import type { AppMessage } from "@/lib/clients/app";
import type { AppProof } from "@/lib/clients/proofs";
import type { Client } from "@/lib/clients/clients";
import { addMessage, listProofs, logWork, markAgentCard } from "@/lib/clients/store";
import { notifyShop } from "@/lib/app/push";
import { askBrain, confirmAction } from "./brain";
import { liveDeps } from "./deps";

/**
 * 앱 대화 화면 ↔ 새 두뇌 (PROMO_AGENT 가 켜진 사람만, /api/app/chat · /api/app/agent/confirm 이 부른다).
 * 사장님 말 · 두뇌 답 · 확인 카드 · 시안 카드를 지금 앱 대화 기록(clients/{id}/messages)에 그대로 남겨
 * 앱 · 웹 화면이 지금 쓰는 말풍선 · 시안 카드를 그대로 쓴다.
 */
const SORRY = "지금은 답을 드리지 못했어요. 잠시 뒤에 다시 말씀해 주세요.";

/** 시안 카드에서 "고쳐 주세요"로 말할 때 두뇌에게 그 시안을 알려 준다 */
export const aboutProof = (text: string, title: string) => (title ? `(사장님이 "${title}" 시안을 두고 한 말) ${text}` : text);

export async function agentReply(user: SessionUser, client: Client, text: string): Promise<AppMessage> {
  const meter = newMeter();
  try {
    const out = await withMeter(meter, () => askBrain(liveDeps(meter, user.role), client, text));
    await recordCost(user, "talk", meter, "ok");
    await logWork(client.id, "answer");
    return await addMessage(client.id, "promo", out.reply || SORRY, false, out.actions.length ? { actions: out.actions.map((a) => ({ id: a.id, title: a.summary })) } : {});
  } catch (e) {
    console.warn("[agent-talk] 답 실패", e instanceof Error ? e.constructor.name : "error");
    await recordCost(user, "talk", meter, "err");
    return addMessage(client.id, "promo", SORRY);
  }
}

/**
 * 확인 카드에 답한다. message 가 있으면 그 카드에 답을 적고 (이미 답한 카드면 null),
 * 두뇌 결과를 앱 대화에 남긴다 (시안이 나왔으면 시안 카드로 붙이고 알림).
 */
export async function agentConfirm(
  user: SessionUser,
  client: Client,
  actionId: string,
  ok: boolean,
  messageId?: string,
): Promise<{ status: string; reply: string; messages: AppMessage[]; proofs: AppProof[] } | null> {
  const meter = newMeter();
  const out = await withMeter(meter, () => confirmAction(liveDeps(meter, user.role), client, actionId, ok));
  await recordCost(user, "talk", meter, out?.action.status === "failed" ? "err" : "ok");
  if (!out) return null;
  const card = messageId ? await markAgentCard(client.id, messageId, actionId, ok ? "done" : "no") : null;
  const messages: AppMessage[] = card ? [card] : [];
  let proofs: AppProof[] = [];
  if (messageId || out.proof || out.draft) {
    // 관리자 시험 시안(draft)은 사장님 시안 목록 · 알림에는 넣지 않고, 그림만 이 답에 붙인다 (그림 주소는 관리자만 열린다)
    const said = await addMessage(client.id, "promo", out.reply, false, { ...(out.proof ? { proof: out.proof } : {}), ...(out.draft ? { draft: out.draft } : {}) });
    messages.push(said);
    if (out.proof) {
      await notifyShop(client.id, said.text);
      proofs = (await listProofs(client.id)).filter((p) => p.id === out.proof);
    }
  }
  return { status: out.action.status, reply: out.reply, messages, proofs };
}
