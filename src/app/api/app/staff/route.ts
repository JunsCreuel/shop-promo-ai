import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { APP_MSG_MAX } from "@/lib/clients/app";
import { CLIENT_ID } from "@/lib/clients/clients";
import { addMessage, getClient, logWork } from "@/lib/clients/store";
import { notifyShop } from "@/lib/app/push";

/** POST /api/app/staff { id, text } — 담당자(관리자)가 사장님 앱 대화에 직접 답한다 */
export async function POST(request: Request) {
  try {
    await requireApiUser("manager");
    const { id, text } = await readJson(
      request,
      z.object({
        id: z.string().regex(CLIENT_ID),
        text: z.string().trim().min(1).max(APP_MSG_MAX),
      }),
    );
    if (!(await getClient(id))) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    const message = await addMessage(id, "staff", text);
    await notifyShop(id, `담당자: ${text}`);
    await logWork(id, "reply");
    return NextResponse.json({ ok: true, message });
  } catch (err) {
    return handleRouteError(err);
  }
}
