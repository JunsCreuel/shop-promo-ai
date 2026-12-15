import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { LEAD_CHANNELS, LEAD_STATUSES, leadChannelOpen, leadOpen, type LeadStatus } from "@/lib/leads/leads";
import { addLead, deleteLead, setLeadStatus } from "@/lib/leads/store";
import { notifyLead } from "@/lib/leads/notify";
import { recordFunnel } from "@/lib/admin/usage";

/**
 * POST /api/leads — 관리 서비스 상담 신청 (로그인 없이). LEAD_FROM 전에는 관리자만 (방침 시행 전).
 * 갈래(kind) = 가게 하나 / 여러 매장 · 본사. 같은 연결 하루 5번 · 전체 하루 200번. 동의(agree: true)가 없으면 받지 않는다.
 * 원하는 채널(channels)은 LEAD_CHANNEL_FROM 전에는 버린다 (방침 시행 전). 저장한 뒤 담당자에게 알리고(notifyLead) 상담 신청 횟수를 센다.
 * PATCH { id, status } · DELETE { id } — 관리자만 (접수 상태 · 지우기).
 */
const text = (max: number) => z.string().trim().max(max);
// 가게 = 가게 이름 · 연락처만 필수 (첫 화면 ConsultForm), 본사 = 담당자 성함 · 업종까지 (LeadForm)
const postSchema = z
  .object({
    kind: z.enum(["shop", "brand"]).default("shop"),
    name: text(30).default(""),
    phone: text(20).regex(/^[\d\s-]{9,20}$/),
    shop: text(40).min(1),
    industry: text(20).default(""),
    area: text(40).default(""),
    note: text(400).default(""),
    channels: z.array(z.enum(LEAD_CHANNELS)).max(LEAD_CHANNELS.length).default([]),
    agree: z.literal(true),
  })
  .refine((b) => b.kind !== "brand" || (b.name.length > 0 && b.industry.length > 0), { message: "빠진 칸이 있어요." });
const DAY = 24 * 60 * 60;
const STATUS_IDS = LEAD_STATUSES.map((s) => s.id) as [LeadStatus, ...LeadStatus[]];

export async function POST(request: Request) {
  try {
    const body = await readJson(request, postSchema);
    const user = await getSessionUser();
    if (!leadOpen(new Date(), user?.role)) throw new HttpError(403, "forbidden", "아직 신청을 받지 않아요.");
    const [mine, all] = await Promise.all([rateLimit(`lead:ip:${clientIpFrom(request.headers)}`, 5, DAY), rateLimit("lead:global", 200, DAY)]);
    if (!mine.ok || !all.ok) throw new HttpError(429, "quota_exceeded", "오늘은 더 신청할 수 없어요.");
    const { agree: _agree, channels, ...lead } = body;
    await addLead({ ...lead, channels: leadChannelOpen(new Date(), user?.role) ? [...new Set(channels)] : [] });
    // 알림 · 통계가 늦거나 실패해도 신청은 받은 것이다
    await Promise.all([notifyLead(lead.industry), recordFunnel("lead", user)]);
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
    const { id, status } = await readJson(request, z.object({ id: z.string().regex(/^[A-Za-z0-9]{10,40}$/), status: z.enum(STATUS_IDS) }));
    const doneAt = await setLeadStatus(id, status);
    return NextResponse.json({ ok: true, doneAt });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    await manager();
    const { id } = await readJson(request, z.object({ id: z.string().regex(/^[A-Za-z0-9]{10,40}$/) }));
    await deleteLead(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
