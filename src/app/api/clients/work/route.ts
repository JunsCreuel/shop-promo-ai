import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { CLIENT_ID } from "@/lib/clients/clients";
import { MANUAL_MAX_MINUTES, MANUAL_WHAT_MAX } from "@/lib/clients/workLog";
import { addManualWork, getClient } from "@/lib/clients/store";

/** POST /api/clients/work { id, what, minutes } — 관리 가게: 앱 밖에서 담당자가 한 일(전화 · 방문 · 직접 올리기)을 이번 달 기록에 더함 */
export async function POST(request: Request) {
  try {
    await requireApiUser("manager");
    const { id, what, minutes } = await readJson(
      request,
      z.object({
        id: z.string().regex(CLIENT_ID),
        what: z.string().trim().min(1).max(MANUAL_WHAT_MAX),
        minutes: z.number().int().min(1).max(MANUAL_MAX_MINUTES),
      }),
    );
    if (!(await getClient(id))) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    return NextResponse.json({ ok: true, work: await addManualWork(id, what, minutes) });
  } catch (err) {
    return handleRouteError(err);
  }
}
