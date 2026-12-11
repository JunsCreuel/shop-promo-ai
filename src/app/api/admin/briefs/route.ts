import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { getManagerEmailsRaw } from "@/lib/env";
import { parseManagerEmails } from "@/lib/auth/roles";
import { CLIENT_ID } from "@/lib/clients/clients";
import { BRIEF_ID } from "@/lib/clients/briefs";
import { getBrief, setBrief } from "@/lib/clients/briefStore";
import { logWork } from "@/lib/clients/store";

/**
 * PATCH /api/admin/briefs { client, id, action, assignee?, memo? } — 관리자: 사장님이 맡긴 홍보물 주문서
 * assign = 대표가 확인하고 담당자에게 전달 (assignee = 관리자 이메일) · sent = 시안 보냄 · close = 닫기 · reopen = 다시 대표 확인으로
 * 정리 중(사장님이 맡기기 전) 주문서는 reopen(대표 확인으로 넘기기) · close 만
 */
export async function PATCH(request: Request) {
  try {
    await requireApiUser("manager");
    const { client, id, action, assignee, memo } = await readJson(
      request,
      z.object({
        client: z.string().regex(CLIENT_ID),
        id: z.string().regex(BRIEF_ID),
        action: z.enum(["assign", "sent", "close", "reopen"]),
        assignee: z.string().trim().toLowerCase().max(120).optional(),
        memo: z.string().trim().max(300).optional(),
      }),
    );
    const brief = await getBrief(client, id);
    if (!brief) throw new HttpError(404, "not_found", "주문서를 찾을 수 없어요.");
    if (brief.status === "talking" && action !== "reopen" && action !== "close")
      throw new HttpError(409, "conflict", "사장님이 아직 정리 중인 주문서예요.");
    if (action === "assign") {
      if (!assignee || !parseManagerEmails(getManagerEmailsRaw()).includes(assignee))
        throw new HttpError(400, "invalid_request", "담당자를 골라 주세요.");
      const b = await setBrief(client, id, "assigned", { assignee, memo: memo ?? "" });
      await logWork(client, "order");
      return NextResponse.json({ ok: true, brief: b });
    }
    const b = await setBrief(
      client,
      id,
      action === "sent" ? "sent" : action === "close" ? "closed" : "review",
    );
    return NextResponse.json({ ok: true, brief: b });
  } catch (err) {
    return handleRouteError(err);
  }
}
