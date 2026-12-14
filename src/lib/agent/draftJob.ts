import "server-only";
import { bucket } from "@/lib/firebase/admin";
import { recordCost } from "@/lib/admin/usage";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { markDraft } from "@/lib/auto/draftMark";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { drawPoster } from "@/lib/auto/posterDraft";
import { FONT_LABEL } from "@/lib/auto/posterDirector";
import { BRIEF_OPENER } from "@/lib/clients/briefs";
import { briefFromChat, briefFromDraft } from "@/lib/clients/briefStore";
import { clientWish } from "@/lib/clients/clients";
import { addDraftProof, logWork } from "@/lib/clients/store";
import { rateLimit } from "@/lib/security/rateLimit";
import { DRAFTS_PER_DAY, draftBrief, draftSummary, draftTexts, type DraftSpec } from "./draft";
import type { ToolContext, ToolOutput } from "./types";

/**
 * 기초 시안 바로 만들기 (사장님이 확인 카드에서 "예"를 누른 뒤에만 불린다).
 * 한 장을 그리고 글자를 대조한다. 대조를 통과하면 워터마크본과 원본을 함께 남긴다:
 *   - 사장님이 부른 것: 사장님 앱에는 워터마크본, 담당자에게는 제작 요청으로 두 장 다
 *   - 관리자 시험: 저장소에만 두고 두뇌 기록에 남긴다 (사장님 앱 · 알림에는 나가지 않음)
 * 통과하지 못하면 주문서로 남겨 담당자가 이어서 만든다. 결과 문장은 확인 카드의 답으로 사장님께 그대로 보인다.
 */
const DAY = 24 * 60 * 60;
const LOOK = "sunburst";
export const agentDraftFile = (clientId: string, key: string, original = false) => `clients/${clientId}/agentDrafts/${key}${original ? "-original" : ""}.jpg`;
export const DRAFT_KEY = /^[A-Za-z0-9_-]{6,40}$/;

/** 시안을 바로 만들 수 있는지: 관리 서비스 이용 가게만 (관리자 시험은 어느 가게든) */
export const canDraft = (ctx: Pick<ToolContext, "client" | "caller">): boolean => ctx.caller === "manager" || ctx.client.paid;

export async function startDraft(spec: DraftSpec, ctx: ToolContext): Promise<ToolOutput> {
  // 카드를 올린 뒤에 서비스가 끝났을 수도 있어 그리기 직전에 다시 본다
  if (!canDraft(ctx)) return fallBack(spec, ctx, "시안은 관리 서비스를 이용하시는 가게에 보여 드려요. 말씀하신 내용은 주문서로 남겨 두었어요.");
  // 병원 홍보물은 의료광고 표현을 사람이 먼저 확인한다
  if (ctx.client.industry === "clinic") return fallBack(spec, ctx, "병원 홍보물은 담당자가 표현을 확인한 뒤 만들어 드려요. 주문서로 남겨 두었어요.");
  if (!isImageConfigured()) return "지금은 시안을 바로 만들 수 없어요. 홍보물 만들기를 맡겨 주시면 담당자가 만들어 드려요.";
  const limit = await rateLimit(`agent-draft:${ctx.client.id}`, DRAFTS_PER_DAY, DAY);
  if (!limit.ok) return `오늘은 시안 바로 만들기를 ${DRAFTS_PER_DAY}번 다 쓰셨어요. 내일 다시 말씀해 주세요.`;
  // 응답 뒤에 이어 돌리지 않고 이 요청 안에서 끝까지 그린다 (App Hosting 은 응답을 보낸 뒤 CPU 를 보장하지 않음).
  // 그래서 확인 주소(/api/app/agent/confirm)의 maxDuration 이 그림 주소(/api/auto/full)와 같은 240초
  return makeDraft(spec, ctx);
}

async function makeDraft(spec: DraftSpec, ctx: ToolContext): Promise<ToolOutput> {
  const { client } = ctx;
  const meter = newMeter();
  let out;
  let marked: Buffer;
  try {
    const { headline, label, points, price, was, aspect } = spec;
    const wish = [spec.wish, clientWish(client)].filter(Boolean).join(", ");
    out = await withMeter(meter, () => drawPoster({ industryId: client.industry, aspect, headline, label, points, price, was, shop: client.name, wish }, draftTexts(spec, client.name)));
    marked = await markDraft(out.image);
  } catch (e) {
    await recordCost(null, "full", meter, "err", LOOK);
    console.warn("[agent] 시안 그리기 실패", e instanceof Error ? e.constructor.name : "error", (e as { status?: number }).status ?? "");
    return fallBack(spec, ctx, "시안을 그리지 못했어요. 주문서로 남겨 두었어요.");
  }
  await recordCost(null, "full", meter, out.textOk ? "ok" : "fail", LOOK);
  console.info("[agent] 시안", JSON.stringify({ passed: out.textOk, tries: out.tries, composition: out.design.composition, won: meterSummary(meter).won }));
  if (!out.textOk) return fallBack(spec, ctx, "이번 시안은 글자가 정확하게 들어가지 않았어요. 주문서로 남겨 두었어요.");

  if (ctx.caller === "manager") {
    const key = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const save = (buf: Buffer, original: boolean) => bucket.file(agentDraftFile(client.id, key, original)).save(buf, { contentType: "image/jpeg", resumable: false, metadata: { cacheControl: "private, max-age=31536000" } });
    await Promise.all([save(marked, false), save(out.image, true)]);
    return { text: `${spec.title} 기초 시안이 준비됐어요. (관리자 시험이라 사장님 앱에는 보내지 않았어요)`, draft: key };
  }
  const proof = await addDraftProof(client.id, spec.title, { marked, original: out.image });
  await briefFromDraft(client.id, proof.id, draftBrief(spec, FONT_LABEL[out.design.font]), draftSummary(spec)).catch((e) => console.error("[agent] 기초 시안 제작 요청 남기기 실패", proof.id, e instanceof Error ? e.constructor.name : "error"));
  // 앱 대화에 시안 카드로 남기고 알림 보내기는 확인을 받은 쪽(lib/agent/appTalk.ts agentConfirm)이 한다
  await logWork(client.id, "send");
  return { text: `${proof.title} 기초 시안이 준비됐어요. 마음에 드시면 좋아요를 눌러 주세요. 로고와 마무리는 디자이너가 작업해 드려요.`, proof: proof.id };
}

/** 그리지 못했을 때: 사장님이 부른 것이면 주문서로 남겨 담당자가 잇는다 */
async function fallBack(spec: DraftSpec, ctx: ToolContext, text: string): Promise<string> {
  if (ctx.caller !== "manager") await briefFromChat(ctx.client.id, BRIEF_OPENER, draftSummary(spec), "").catch(() => null);
  return ctx.caller === "manager" ? `${text.replace("주문서로 남겨 두었어요.", "")}(관리자 시험이라 주문서는 남기지 않았어요)` : text;
}
