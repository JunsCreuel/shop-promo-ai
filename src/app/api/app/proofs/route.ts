import { NextResponse } from "next/server";
import { followProof, listBriefs, setBrief } from "@/lib/clients/briefStore";
import { BRIEF_ID } from "@/lib/clients/briefs";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { CLIENT_ID } from "@/lib/clients/clients";
import { PROOF_ID } from "@/lib/clients/proofs";
import { notifyShop } from "@/lib/app/push";
import { logWork, addMessage, addProof, decideProof, getClient } from "@/lib/clients/store";
import { getDesign, slotPicture, slotPictures } from "@/lib/designs/designs";
import { appCaller } from "@/lib/app/device";

/**
 * 사장님 앱 시안 확인.
 * GET ?design=ID (관리자) = 그 디자인의 시안 칸 그림 주소들 (보낼 시안 고르기)
 * POST { client, design, slot, title? } (관리자) = 시안 한 장을 사장님 앱으로 보내고 대화에 카드를 남김
 * PATCH { id } (사장님) = 시안 카드에서 "좋아요" — 확정하고 대화에 남김
 */
const DESIGN_ID = /^[A-Za-z0-9_-]{6,40}$/;

export async function GET(request: Request) {
  try {
    const user = await requireApiUser("manager");
    const design = new URL(request.url).searchParams.get("design") ?? "";
    if (!DESIGN_ID.test(design)) throw new HttpError(400, "invalid_request", "디자인이 없어요.");
    return NextResponse.json({ ok: true, slots: await slotPictures(user, design) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser("manager");
    const {
      client: id,
      design,
      slot,
      title,
      brief,
    } = await readJson(
      request,
      z.object({
        client: z.string().regex(CLIENT_ID),
        design: z.string().regex(DESIGN_ID),
        slot: z.number().int().min(0).max(9),
        title: z.string().trim().max(60).optional(),
        brief: z.union([z.string().regex(BRIEF_ID), z.literal("")]).optional(),
      }),
    );
    const client = await getClient(id);
    if (!client) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    const d = await getDesign(user, design);
    const img = await slotPicture(user, design, slot);
    if (!img) throw new HttpError(404, "not_found", "이 시안 그림을 찾을 수 없어요.");
    // 이 시안을 만든 제작 요청 (고르지 않았으면 담당자가 만들던 가장 오래된 것, "" = 제작 요청 없이) — 보낸 뒤 "시안 보냄"으로
    const jobs = (await listBriefs(id).catch(() => [])).filter((b) => b.status === "assigned");
    const job = brief === undefined ? jobs.pop() : jobs.find((b) => b.id === brief);
    // 디자인 제목 "딸기 라떼 6,500원 · 가게 이름" 에서 가게 이름은 뺀다 (사장님 앱에서는 늘 자기 가게). 제작 요청이 있으면 그 제목
    const raw = (title || job?.summary?.title || d.title || "").trim();
    const name = raw.endsWith(`· ${client.name}`)
      ? raw.slice(0, -`· ${client.name}`.length).trim()
      : raw;
    const proof = await addProof(id, name || "홍보물 시안", design, slot, img, job?.id ?? "");
    const message = await addMessage(
      id,
      "promo",
      `${proof.title} 시안이 준비됐어요. 확인해 주세요.`,
      false,
      { proof: proof.id },
    );
    await notifyShop(id, message.text);
    await logWork(id, "send");
    if (job) await setBrief(id, job.id, "sent", { fix: "" }).catch(() => null);
    return NextResponse.json({ ok: true, proof, message });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { id } = await readJson(request, z.object({ id: z.string().regex(PROOF_ID) }));
    const { client } = await appCaller(request);
    const proof = await decideProof(client.id, id, "approved");
    if (!proof) throw new HttpError(409, "conflict", "이미 확정한 시안이에요.");
    await followProof(client.id, proof.id, "approved").catch(() => null);
    const messages = [
      await addMessage(client.id, "owner", `${proof.title} 시안 좋아요.`, false, {
        proof: proof.id,
      }),
      await addMessage(
        client.id,
        "promo",
        "확정했어요. 받은 홍보물에서 다운로드할 수 있어요.",
        false,
        { work: [`확정: ${proof.title}`] },
      ),
    ];
    return NextResponse.json({ ok: true, proof, messages });
  } catch (err) {
    return handleRouteError(err);
  }
}
