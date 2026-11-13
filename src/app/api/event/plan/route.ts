import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { recordTime, recordUsage } from "@/lib/admin/usage";
import { isAiConfigured } from "@/lib/auto/analyze";
import { generatePlan } from "@/lib/event/plan";
import { PROMPTS } from "@/lib/event/prompts";
import { buildFacts } from "@/lib/event/schema";
import { EVENT_ID_RE, getEventForUser, savePlanRecord } from "@/lib/event/store";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";

/**
 * POST /api/event/plan — 행사 홍보 세트 2단계: 저장된 행사로 모든 채널 문구를 만든다 (lib/event/plan.ts).
 * body: { eventId }. 크레딧은 아직 차감하지 않고(2026-11-13 사용자 결정) 1인 하루 10번만. 원가는 매번 plans/ 에 남긴다.
 * 가게 정보는 지금 저장된 값으로 표기를 다시 만든다 (그사이 전화번호를 고쳤으면 새 번호로).
 */

const bodySchema = z.object({ eventId: z.string().regex(EVENT_ID_RE) });

const PER_USER_PER_DAY = 10;
const PER_MANAGER_PER_DAY = 50;
const GLOBAL_PER_DAY = 500;
const DAY = 24 * 60 * 60;

export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return jsonError(503, "not_implemented", "세트 만들기가 아직 연결되지 않았어요.");

    const found = await getEventForUser(user.uid, body.eventId);
    if (!found) throw new HttpError(404, "not_found", "행사를 찾을 수 없어요. 다시 저장해 주세요.");

    const limit = user.role === "manager" ? PER_MANAGER_PER_DAY : PER_USER_PER_DAY;
    const [mine, all] = await Promise.all([rateLimit(`eventplan:uid:${user.uid}`, limit, DAY), rateLimit("eventplan:global", GLOBAL_PER_DAY, DAY)]);
    if (!mine.ok || !all.ok) throw new HttpError(429, "quota_exceeded", `세트 만들기는 하루 ${limit}번까지예요. 내일 다시 시도해 주세요.`);

    const { store, event, storeId } = found;
    const facts = buildFacts(
      { name: store.name, area: store.area, phone: store.phone, address: store.address ?? "", naverBookingUrl: store.naverBookingUrl ?? "", features: store.features ?? [] },
      event.input,
      store.country,
      store.language,
    );
    const run = await generatePlan({ country: store.country, language: store.language, industry: store.industry, facts, input: event.input, phoneDigits: store.phone });

    const at = new Date().toISOString();
    await savePlanRecord(
      storeId,
      body.eventId,
      {
        ok: run.ok,
        reason: run.ok ? "ok" : run.reason,
        plan: run.ok ? run.plan : (run.last ?? null),
        failures: run.ok ? [] : run.failures,
        attempts: run.attempts.length,
        costUsd: run.costUsd,
        ms: run.ms,
        promptVersion: run.promptVersion,
        model: run.model,
        by: user.uid,
        at,
      },
      facts,
    ).catch((e) => console.warn("[event/plan] 기록 실패", e instanceof Error ? e.message : ""));
    await Promise.all([recordUsage(user, "eventPlan"), recordTime("eventPlan", run.ms)]);

    if (!run.ok) {
      const L = PROMPTS[store.language];
      return NextResponse.json(
        {
          ok: false,
          code: "internal_error",
          message: run.reason === "refusal" ? "이 내용으로는 만들 수 없어요. 문장을 바꿔 다시 시도해 주세요." : "세트를 만들지 못했어요. 다시 시도해 주세요.",
          // 관리자에게만 어디서 떨어졌는지
          ...(user.role === "manager" ? { failures: run.failures.map(L.failureText) } : {}),
        },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true, plan: run.plan, facts, ms: run.ms, attempts: run.attempts.length });
  } catch (err) {
    return handleRouteError(err);
  }
}
