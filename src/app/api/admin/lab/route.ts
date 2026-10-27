import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { LAB_MODELS, labPrompt, runLab, type LabModel } from "@/lib/auto/posterLab";

/** POST /api/admin/lab — 포스터 통째로 그리기 시험 (관리자만, 크레딧 없음, 하루 30번) */
const s = (n: number) => z.string().trim().max(n).default("");
const bodySchema = z.object({
  brief: z.object({
    shop: z.string().trim().min(1).max(40),
    industry: s(60),
    headline: z.string().trim().min(1).max(40),
    sub: s(60),
    points: z.array(z.string().trim().max(30)).max(4).default([]),
    menus: z.array(z.string().trim().max(40)).max(4).default([]),
    offer: s(30),
    period: s(30),
    phone: s(20),
    mood: s(60),
  }),
  aspect: z.enum(["9:16", "3:4", "1:1"]),
  models: z.array(z.enum(Object.keys(LAB_MODELS) as [LabModel, ...LabModel[]])).min(1).max(2),
  count: z.number().int().min(1).max(2).default(2),
});

export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser("manager");
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "사진 기능이 아직 연결되지 않았어요.");
    const limit = await rateLimit(`adminlab:${user.uid}`, 30, 24 * 60 * 60);
    if (!limit.ok) throw new HttpError(429, "quota_exceeded", "오늘 시험 횟수를 다 썼어요.");
    const b = { ...body.brief, points: body.brief.points.filter(Boolean), menus: body.brief.menus.filter(Boolean), industry: body.brief.industry || "local" };
    const prompt = labPrompt(b, body.aspect);
    const results = await Promise.all(
      body.models.map(async (m) => {
        try {
          return { model: m, label: LAB_MODELS[m].label, images: await runLab(m, prompt, body.aspect, body.count) };
        } catch (e) {
          const code = String((e as { status?: unknown }).status ?? "api");
          return { model: m, label: LAB_MODELS[m].label, images: [] as string[], error: `만들지 못했어요 (원인 코드 ${code})` };
        }
      }),
    );
    return NextResponse.json({ ok: true, prompt, results });
  } catch (err) {
    return handleRouteError(err);
  }
}
