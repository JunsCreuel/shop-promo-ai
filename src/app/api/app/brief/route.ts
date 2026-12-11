import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";
import { BRIEF_ID, BRIEF_OPENER, BRIEF_TEXT_MAX, nextSummary } from "@/lib/clients/briefs";
import { addBriefTurn, getBrief, listBriefs, setBrief, startBrief } from "@/lib/clients/briefStore";
import { PLAN_ID, monthKey } from "@/lib/clients/plan";
import { addMessage, getPlan, logWork, setPlanStatus } from "@/lib/clients/store";
import { appCaller } from "@/lib/app/device";
import { briefReply } from "@/lib/app/briefAgent";

/**
 * 사장님 앱 "홍보물 만들어 보기" — 대화로 원하는 홍보물을 정리해 맡긴다.
 * POST { plan? } = 시작 (홍보 달력 제안에서 시작하면 그 제안을 들고. 정리 중인 주문서가 사흘 안에 있으면 이어서). 첫 말은 정해 둔 글 (0원)
 * PUT { id, text } = 사장님 말 → PROMO 매니저 답 + 정리본 (한 번 약 1~3원, 대화와 같은 하루 횟수 통)
 * PATCH { id, action } = submit 이대로 맡기기 (대표 확인 대기) · cancel 그만두기
 */
const DAY = 24 * 60 * 60;
const FALLBACK = "말씀 잘 받았어요. 조금 더 자세히 말씀해 주시겠어요?";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const { plan } = await readJson(
      request,
      z.object({ plan: z.string().regex(PLAN_ID).optional() }),
    );
    const { client } = await appCaller(request);
    if (plan) {
      const item = (await getPlan(client.id, monthKey(new Date())))?.items.find(
        (it) => it.id === plan,
      );
      if (!item) throw new HttpError(404, "not_found", "제안을 찾을 수 없어요.");
      const from = `${item.when} · ${item.kind} · ${item.title}`;
      const brief = await startBrief(
        client.id,
        `${item.when} ${item.kind} "${item.title}"를 준비할게요. 어떤 느낌으로 제작을 원하시나요? 따뜻한 느낌, 깔끔한 느낌, 눈에 띄는 느낌 중에서 골라 주셔도 돼요.`,
        from,
        plan,
      );
      return NextResponse.json({ ok: true, brief });
    }
    const recent = (await listBriefs(client.id, 5)).find(
      (b) => b.status === "talking" && Date.now() - Date.parse(b.updatedAt) < 3 * DAY * 1000,
    );
    return NextResponse.json({
      ok: true,
      brief: recent ?? (await startBrief(client.id, BRIEF_OPENER)),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const { id, text } = await readJson(
      request,
      z.object({
        id: z.string().regex(BRIEF_ID),
        text: z.string().trim().min(1).max(BRIEF_TEXT_MAX),
      }),
    );
    const { user, client } = await appCaller(request);
    const brief = await getBrief(client.id, id);
    if (!brief) throw new HttpError(404, "not_found", "주문서를 찾을 수 없어요.");
    if (brief.status !== "talking")
      throw new HttpError(409, "conflict", "이미 맡긴 주문이에요. 대화 탭에서 말씀해 주세요.");
    if (user.role !== "manager") {
      const [mine, all] = await Promise.all([
        rateLimit(`talk:user:${user.uid}`, 100, DAY),
        rateLimit("understand:global", 3000, DAY),
      ]);
      if (!mine.ok || !all.ok)
        throw new HttpError(
          429,
          "quota_exceeded",
          "오늘은 대화를 더 할 수 없어요. 내일 다시 말씀해 주세요.",
        );
    }
    const talk = [...brief.talk, { who: "owner" as const, text, at: new Date().toISOString() }];
    let reply = "";
    let summary = brief.summary;
    if (isAiConfigured()) {
      const meter = newMeter();
      try {
        const a = await withMeter(meter, () => briefReply(client, talk, brief.from));
        reply = a.reply;
        summary = nextSummary(brief.summary, a.summary, a.draft);
        await recordCost(user, "talk", meter, "ok");
      } catch (e) {
        console.warn("[app-brief] 답 실패", e instanceof Error ? e.constructor.name : "error");
        await recordCost(user, "talk", meter, "err");
      }
    }
    const next = await addBriefTurn(client.id, brief, text, reply || FALLBACK, summary);
    await logWork(client.id, "answer");
    return NextResponse.json({ ok: true, brief: next });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { id, action } = await readJson(
      request,
      z.object({ id: z.string().regex(BRIEF_ID), action: z.enum(["submit", "cancel"]) }),
    );
    const { client } = await appCaller(request);
    const brief = await getBrief(client.id, id);
    if (!brief || brief.status !== "talking")
      throw new HttpError(404, "not_found", "주문서를 찾을 수 없어요.");
    if (action === "cancel")
      return NextResponse.json({
        ok: true,
        brief: await setBrief(client.id, id, "closed"),
        messages: [],
      });
    if (!brief.summary)
      throw new HttpError(400, "invalid_request", "무엇을 만들지 조금 더 말씀해 주세요.");
    const done = await setBrief(client.id, id, "review");
    if (PLAN_ID.test(brief.plan))
      await setPlanStatus(client.id, monthKey(new Date()), brief.plan, "approved").catch(
        () => null,
      );
    const messages = [
      await addMessage(
        client.id,
        "owner",
        `홍보물 만들어 보기: ${brief.summary.title} 맡길게요.`,
        true,
        { work: [`주문서: ${brief.summary.kind} · ${brief.summary.title}`] },
      ),
      await addMessage(
        client.id,
        "promo",
        "정리본을 접수했어요. 확인한 뒤 담당자가 시안을 만들어 이 대화로 보내 드릴게요.",
      ),
    ];
    await logWork(client.id, "understand");
    return NextResponse.json({ ok: true, brief: done, messages });
  } catch (err) {
    return handleRouteError(err);
  }
}
