import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { resultTalk } from "@/lib/auto/resultTalk";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost, recordUsage } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";
import { UNDERSTAND_MAX } from "@/components/auto-banner/agent/understandCheck";
import { TALK_KEEP } from "@/components/auto-banner/agent/agentTalk";
import type { ShopTaste, TasteId } from "@/lib/taste/tastes";
import type { SessionUser } from "@/lib/types";
import { LINES_MAX } from "@/components/auto-banner/agent/resultPlan";
import { getTaste, keepPicks } from "@/lib/taste/store";
import { slotImage } from "@/lib/designs/designs";
import sharp from "sharp";

/**
 * POST /api/auto/result-talk — 결과 뒤 대화 (대화 에이전트 2단계, 2026-12-03 대표 "에이전트 고도화 작업 진행"). 크레딧 없음, 한 번 약 1~3원.
 * 시안 아래 "디테일 수정"에 적은 말 → 할 일(고치기 · 다른 시안 · 다시 · 다른 크기 · 답만) + 고칠 줄 · 모양 지시. 그리기는 손님이 카드의 버튼을 누를 때 /api/auto/full 로.
 * 결과 화면은 로그인 뒤라 로그인한 사람만. 남용 막기: 계정당 하루 100번 · 사이트 전체는 만들기 대화와 같은 하루 3,000번 통.
 * 말에 드러난 디자인 취향은 가게 취향으로 남기고(taste), 이번에 새로 남긴 것(learned)을 같이 준다 — 화면이 보여 주고 지울 수 있게 (2026-12-04 대표 "2번도 진행해").
 * 횟수를 넘거나 글 AI 가 안 되거나 실패하면 result: null — 화면은 예전 디테일 수정 그대로(사장님 말 = 모양 지시)로 간다.
 */
const bodySchema = z.object({
  text: z.string().trim().min(1).max(UNDERSTAND_MAX),
  /** 고른 시안을 그린 글 줄 (서버 그리기 글 칸과 같은 규칙) */
  lines: z.array(z.string().trim().max(60)).max(LINES_MAX).default([]),
  look: z.string().max(30).default(""),
  aspect: z.string().max(12).default(""),
  /** 다시 그릴 수 있는 다른 크기 (화면이 정함, 웹배너 올릴 곳 크기면 비움) */
  sizes: z.array(z.object({ id: z.string().regex(/^\d{1,2}:\d{1,2}$/), name: z.string().max(30) })).max(6).default([]),
  talk: z.array(z.object({ who: z.enum(["owner", "promo"]), text: z.string().max(UNDERSTAND_MAX) })).max(TALK_KEEP).optional(),
  /** 고른 시안 (저장된 그림을 서버가 읽어 작게 줄여 글 AI 에 보임 — 어느 자리를 고칠지) */
  designId: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/).optional(),
  slot: z.number().int().min(0).max(9).optional(),
});

/** 시안 그림을 긴 변 768 로 (한 번 약 1~2원 더). 못 읽으면 그림 없이 */
async function draftImage(user: SessionUser, designId?: string, slot?: number): Promise<{ data: string; type: "image/jpeg" } | undefined> {
  if (!designId || slot === undefined) return undefined;
  try {
    const img = await slotImage(user, designId, slot);
    if (!img) return undefined;
    const buf = await sharp(img.buf).resize(768, 768, { fit: "inside" }).jpeg({ quality: 80 }).toBuffer();
    return { data: buf.toString("base64"), type: "image/jpeg" };
  } catch {
    return undefined;
  }
}

const PER_USER_PER_DAY = 100;
const GLOBAL_PER_DAY = 3000;
const DAY = 24 * 60 * 60;

export const maxDuration = 30;

/** 취향 남기기 (못 남겨도 답은 준다) */
async function remember(user: SessionUser, tastes: TasteId[]): Promise<{ taste?: ShopTaste; learned?: TasteId[] }> {
  try {
    const before = await getTaste(user);
    const taste = await keepPicks(user, tastes);
    return { taste, learned: taste.picks.filter((id) => !before.picks.includes(id)) };
  } catch (e) {
    console.warn("[taste] 남기지 못함", e instanceof Error ? e.constructor.name : "error");
    return {};
  }
}

const quiet = () => NextResponse.json({ ok: true, result: null });

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return quiet();
    const manager = user.role === "manager";
    if (!manager) {
      // 전체 통은 만들기 대화(understand)와 같이 센다 — 글 AI 하루 쓰임을 한 곳에서 막으려고
      const [mine, all] = await Promise.all([rateLimit(`talk:user:${user.uid}`, PER_USER_PER_DAY, DAY), rateLimit("understand:global", GLOBAL_PER_DAY, DAY)]);
      if (!mine.ok || !all.ok) return quiet();
    }
    const meter = newMeter();
    try {
      const image = await draftImage(user, body.designId, body.slot);
      const { plan, tastes, rawTarget } = await withMeter(meter, () => resultTalk({ ...body, image }));
      const kept = tastes.length ? await remember(user, tastes) : {};
      await Promise.all([recordCost(user, "talk", meter, "ok"), recordUsage(user, "talk")]);
      return NextResponse.json({ ok: true, result: plan, ...kept, ...(manager ? { cost: meterSummary(meter), rawTarget } : {}) });
    } catch {
      await recordCost(user, "talk", meter, "err");
      return quiet();
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
