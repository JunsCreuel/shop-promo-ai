import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { leadOpen } from "@/lib/leads/leads";
import { addLead, deleteLead, setLeadDone } from "@/lib/leads/store";

/**
 * POST /api/leads — 관리 서비스 상담 신청 (로그인 없이). LEAD_FROM 전에는 관리자만 (방침 시행 전).
 * 갈래(kind) = 가게 하나 / 여러 매장 · 본사. 같은 연결 하루 5번 · 전체 하루 200번. 동의(agree: true)가 없으면 받지 않는다.
 * PATCH { id, done } · DELETE { id } — 관리자만 (상담 완료 표시 · 지우기).
 */
const text = (max: number) => z.string().trim().max(max);
// 갈래마다 필수 칸이 다르다: 가게 = 지역, 본사 = 담당자 성함 (LeadForm 과 같게)
const postSchema = z
  .object({
    kind: z.enum(["shop", "brand"]).default("shop"),
    name: text(30).default(""),
    phone: text(20).regex(/^[\d\s-]{9,20}$/),
    shop: text(40).min(1),
    industry: text(20).min(1),
    area: text(40).default(""),
    note: text(400).default(""),
    agree: z.literal(true),
  })
  .refine((b) => (b.kind === "brand" ? b.name.length > 0 : b.area.length > 0), {
    message: "빠진 칸이 있어요.",
  });
const DAY = 24 * 60 * 60;

export async function POST(request: Request) {
  try {
    const body = await readJson(request, postSchema);
    const user = await getSessionUser();
    if (!leadOpen(new Date(), user?.role))
      throw new HttpError(403, "forbidden", "아직 신청을 받지 않아요.");
    const [mine, all] = await Promise.all([
      rateLimit(`lead:ip:${clientIpFrom(request.headers)}`, 5, DAY),
      rateLimit("lead:global", 200, DAY),
    ]);
    if (!mine.ok || !all.ok)
      throw new HttpError(429, "quota_exceeded", "오늘은 더 신청할 수 없어요.");
    const { agree: _agree, ...lead } = body;
    await addLead(lead);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

async function manager() {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
  if (user.role !== "manager") throw new HttpError(403, "forbidden", "관리자만 할 수 있어요.");
}

export async function PATCH(request: Request) {
  try {
    await manager();
    const { id, done } = await readJson(
      request,
      z.object({ id: z.string().regex(/^[A-Za-z0-9]{10,40}$/), done: z.boolean() }),
    );
    await setLeadDone(id, done);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    await manager();
    const { id } = await readJson(
      request,
      z.object({ id: z.string().regex(/^[A-Za-z0-9]{10,40}$/) }),
    );
    await deleteLead(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
