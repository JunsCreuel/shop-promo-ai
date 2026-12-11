import "server-only";
import { bucket } from "@/lib/firebase/admin";
import { INDUSTRIES, type IndustryId } from "@/components/auto-banner/brief";
import { recordCost } from "@/lib/admin/usage";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { fullRender } from "@/lib/auto/fullRender";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { notifyShop } from "@/lib/app/push";
import { BRIEF_OPENER } from "@/lib/clients/briefs";
import { briefFromChat } from "@/lib/clients/briefStore";
import { addMessage, addProof, logWork } from "@/lib/clients/store";
import { rateLimit } from "@/lib/security/rateLimit";
import { DRAFTS_PER_DAY, draftSummary, draftTexts, type DraftSpec } from "./draft";
import type { ToolContext, ToolOutput } from "./types";

/**
 * 시안 바로 만들기 (사장님이 확인 카드에서 "예"를 누른 뒤에만 불린다).
 * 지금 엔진으로 한 장을 그리고 글자를 대조한다. 대조를 통과하면:
 *   - 사장님이 부른 것: 사장님 앱 시안으로 보낸다 (지금 담당자가 보내는 것과 같은 카드 · 알림)
 *   - 관리자 시험: 저장소에만 두고 두뇌 기록에 남긴다 (사장님 앱 · 알림에는 나가지 않음)
 * 통과하지 못하면 주문서로 남겨 담당자가 이어서 만든다. 결과 문장은 확인 카드의 답으로 사장님께 그대로 보인다.
 */
const DAY = 24 * 60 * 60;
export const agentDraftFile = (clientId: string, key: string) => `clients/${clientId}/agentDrafts/${key}.jpg`;
export const DRAFT_KEY = /^[A-Za-z0-9_-]{6,40}$/;

export async function startDraft(spec: DraftSpec, ctx: ToolContext): Promise<ToolOutput> {
  if (!isImageConfigured()) return "지금은 시안을 바로 만들 수 없어요. 홍보물 만들기를 맡겨 주시면 담당자가 만들어 드려요.";
  const limit = await rateLimit(`agent-draft:${ctx.client.id}`, DRAFTS_PER_DAY, DAY);
  if (!limit.ok) return `오늘은 시안 바로 만들기를 ${DRAFTS_PER_DAY}번 다 쓰셨어요. 내일 다시 말씀해 주세요.`;
  // 응답 뒤에 이어 돌리지 않고 이 요청 안에서 끝까지 그린다 (App Hosting 은 응답을 보낸 뒤 CPU 를 보장하지 않음).
  // 그래서 확인 주소(/api/app/agent/confirm)의 maxDuration 이 그림 주소(/api/auto/full)와 같은 240초
  return makeDraft(spec, ctx);
}

async function makeDraft(spec: DraftSpec, ctx: ToolContext): Promise<ToolOutput> {
  const { client } = ctx;
  const texts = draftTexts(spec, client.name);
  const industryId = INDUSTRIES.some((i) => i.id === client.industry) ? (client.industry as IndustryId) : "";
  const industry = INDUSTRIES.find((i) => i.id === client.industry)?.label ?? client.industry;
  const meter = newMeter();
  let out;
  try {
    out = await withMeter(meter, () =>
      fullRender({ image: "", look: "nodraft", art: "collage", texts, subject: spec.headline.replace(/\n/g, " "), industry, industryId, aspect: spec.aspect, price: spec.price, was: spec.was, wish: spec.wish }),
    );
  } catch (e) {
    await recordCost(null, "full", meter, "err", "nodraft");
    console.warn("[agent] 시안 그리기 실패", e instanceof Error ? e.constructor.name : "error");
    return fallBack(spec, ctx, "시안을 그리지 못했어요. 주문서로 남겨 두었어요.");
  }
  const passed = out.checked && out.textOk === true;
  await recordCost(null, "full", meter, passed ? "ok" : "fail", "nodraft");
  console.info("[agent] 시안", JSON.stringify({ passed, tries: out.tries, won: meterSummary(meter).won }));
  if (!passed) return fallBack(spec, ctx, "이번 시안은 글자가 정확하게 들어가지 않았어요. 주문서로 남겨 두었어요.");

  const buf = Buffer.from(out.image.split(",")[1] ?? "", "base64");
  if (ctx.caller === "manager") {
    const key = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    await bucket.file(agentDraftFile(client.id, key)).save(buf, { contentType: "image/jpeg", resumable: false, metadata: { cacheControl: "private, max-age=31536000" } });
    return { text: `${spec.title} 시안이 준비됐어요. (관리자 시험이라 사장님 앱에는 보내지 않았어요)`, draft: key };
  }
  const proof = await addProof(client.id, spec.title, "", 0, { buf, type: "image/jpeg" });
  const text = `${proof.title} 시안이 준비됐어요. 확인해 주세요.`;
  const message = await addMessage(client.id, "promo", text, false, { proof: proof.id });
  await notifyShop(client.id, message.text);
  await logWork(client.id, "send");
  return { text, proof: proof.id };
}

/** 그리지 못했을 때: 사장님이 부른 것이면 주문서로 남겨 담당자가 잇는다 */
async function fallBack(spec: DraftSpec, ctx: ToolContext, text: string): Promise<string> {
  if (ctx.caller !== "manager") await briefFromChat(ctx.client.id, BRIEF_OPENER, draftSummary(spec), "").catch(() => null);
  return ctx.caller === "manager" ? `${text.replace("주문서로 남겨 두었어요.", "")}(관리자 시험이라 주문서는 남기지 않았어요)` : text;
}
