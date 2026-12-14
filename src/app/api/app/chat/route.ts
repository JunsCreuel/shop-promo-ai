import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";
import { APP_MSG_MAX } from "@/lib/clients/app";
import { approvedLine, PROOF_ID, type AppProof } from "@/lib/clients/proofs";
import { addMessage, decideProof, listMessages, listProofs, logWork } from "@/lib/clients/store";
import { briefFromChat, followProof } from "@/lib/clients/briefStore";
import { BRIEF_OPENER } from "@/lib/clients/briefs";
import { appCaller } from "@/lib/app/device";
import { managerReply, type ManagerAnswer } from "@/lib/app/managerTalk";
import { resolveActs, workLines } from "@/lib/app/acts";
import { agentAllowed, agentMode } from "@/lib/agent/flag";
import { aboutProof, agentReply } from "@/lib/agent/appTalk";

/**
 * POST /api/app/chat { text, proof? } — 사장님 앱 대화 (proof = 시안 카드에서 "고쳐 주세요"로 말할 때 그 시안).
 * 사장님 말을 남기고, 글 AI 가 뜻을 알아들어(제작 부탁 · 시안 좋아요 · 고쳐 주세요 · 가게 정보 바뀜) 처리한 뒤 PROMO 매니저 답을 남긴다 (한 번 약 1~3원).
 * 사장님 = 계정 하루 100번 · 사이트 전체는 만들기 대화와 같은 하루 3,000번 통. 글 AI 가 안 되면 담당자가 확인한다는 답.
 * PROMO_AGENT 스위치가 이 사람에게 켜져 있으면 새 두뇌가 답한다 (lib/agent/appTalk.ts, 기본은 관리자만).
 */
const FALLBACK = "말씀 잘 받았어요. 담당자가 확인하고 이 대화에서 답드릴게요.";
const DAY = 24 * 60 * 60;
// 새 두뇌는 도구를 여러 번 부를 수 있어 길게 (스위치가 꺼져 있으면 지금처럼 몇 초)
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const { user, client } = await appCaller(request);
    const { text, proof } = await readJson(request, z.object({ text: z.string().trim().min(1).max(APP_MSG_MAX), proof: z.string().regex(PROOF_ID).optional() }));
    if (user.role !== "manager") {
      const [mine, all] = await Promise.all([rateLimit(`talk:user:${user.uid}`, 100, DAY), rateLimit("understand:global", 3000, DAY)]);
      if (!mine.ok || !all.ok) throw new HttpError(429, "quota_exceeded", "오늘은 대화를 더 할 수 없어요. 내일 다시 말씀해 주세요.");
    }
    const [history, all] = await Promise.all([listMessages(client.id, 24), listProofs(client.id)]);
    const pending = all
      .filter((p) => p.status === "sent")
      .reverse()
      .map((p, i) => ({ label: `시안${i + 1}`, id: p.id, title: p.title }));
    const about = proof && pending.some((p) => p.id === proof) ? proof : "";
    const said = await addMessage(client.id, "owner", text, false, about ? { proof: about } : {});
    if (agentAllowed(user.role, agentMode())) {
      const reply = await agentReply(user, client, aboutProof(text, pending.find((p) => p.id === about)?.title ?? ""));
      return NextResponse.json({ ok: true, messages: [said, reply], proofs: [] });
    }

    let answer: ManagerAnswer = { reply: "", acts: [], change: null };
    if (isAiConfigured()) {
      const meter = newMeter();
      try {
        const aboutTitle = pending.find((p) => p.id === about);
        answer = await withMeter(meter, () => managerReply(client, history, text, pending, aboutTitle ? `${aboutTitle.label}: ${aboutTitle.title}` : ""));
        await recordCost(user, "talk", meter, "ok");
      } catch (e) {
        console.warn("[app-talk] 답 실패", e instanceof Error ? e.constructor.name : "error");
        await recordCost(user, "talk", meter, "err");
      }
    }

    // 알아들은 일 처리: 좋아요 · 고쳐 주세요는 그 시안에 적는다
    const acts = resolveActs(answer.acts, pending, about);
    const decided: AppProof[] = [];
    for (const a of acts) {
      if ((a.kind === "approve" || a.kind === "revise") && a.proof) {
        const p = await decideProof(client.id, a.proof.id, a.kind === "approve" ? "approved" : "revise", a.detail);
        if (p) {
          decided.push(p);
          await followProof(client.id, p.id, p.status === "approved" ? "approved" : "revise", a.detail).catch(() => null);
        }
      }
    }
    const work = workLines(acts);
    const ask = acts.some((a) => a.kind === "request" || a.kind === "revise");
    const ok = decided.find((p) => p.status === "approved");
    const fallback = answer.change ? "가게 정보를 이렇게 바꿀까요?" : ok ? approvedLine(ok.stage) : FALLBACK;
    const reply = await addMessage(client.id, "promo", answer.reply || fallback, ask, { work, ...(answer.change ? { change: answer.change } : {}), ...(acts.some((a) => a.kind === "request") ? { offer: "brief" as const } : {}) });
    // 제작 부탁은 주문서로도 남긴다 (제작 요청 목록 "정리 중"에 보이고, 사장님이 "홍보물 만들어 보기"를 열면 거기서 이어 감)
    if (acts.some((a) => a.kind === "request")) await briefFromChat(client.id, BRIEF_OPENER, text, reply.text).catch((e) => console.warn("[app-talk] 주문서 남기기 실패", e instanceof Error ? e.constructor.name : "error"));
    // 일한 시간 기록: 답 한 번 + 알아듣고 정리한 일(제작 · 수정 · 확정 · 정보 변경)
    await logWork(client.id, "answer");
    await logWork(client.id, "understand", acts.filter((a) => a.kind !== "question" && a.kind !== "other").length + (answer.change ? 1 : 0));
    return NextResponse.json({ ok: true, messages: [said, reply], proofs: decided });
  } catch (err) {
    return handleRouteError(err);
  }
}
