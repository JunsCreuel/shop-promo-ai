import "server-only";
import { notifyShop } from "@/lib/app/push";
import type { AppMessage } from "./app";
import type { Brief } from "./briefs";
import { setBrief } from "./briefStore";
import type { AppProof } from "./proofs";
import { addMessage, addProof, logWork } from "./store";

/** 담당자가 만든 완성본을 사장님 앱으로: 시안 카드 · 알림 · 일한 시간, 제작 요청은 "시안 보냄"으로 */
export async function sendProof(clientId: string, o: { title: string; img: { buf: Buffer; type: string }; designId?: string; slot?: number; brief?: Pick<Brief, "id" | "draft"> }): Promise<{ proof: AppProof; message: AppMessage }> {
  const proof = await addProof(clientId, o.title, o.designId ?? "", o.slot ?? 0, o.img, o.brief?.id ?? "");
  const message = await addMessage(clientId, "promo", `${proof.title} ${o.brief?.draft ? "완성본이" : "시안이"} 준비됐어요. 확인해 주세요.`, false, { proof: proof.id });
  await notifyShop(clientId, message.text);
  await logWork(clientId, "send");
  if (o.brief) await setBrief(clientId, o.brief.id, "sent", { fix: "" }).catch(() => null);
  return { proof, message };
}
