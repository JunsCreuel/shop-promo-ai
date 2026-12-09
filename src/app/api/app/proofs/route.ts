import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { appOpen } from "@/lib/clients/app";
import { CLIENT_ID } from "@/lib/clients/clients";
import { PROOF_ID } from "@/lib/clients/proofs";
import { addMessage, addProof, decideProof, getClient } from "@/lib/clients/store";
import { getDesign, slotPicture, slotPictures } from "@/lib/designs/designs";
import { appClient } from "@/lib/app/whose";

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
    const { client: id, design, slot, title } = await readJson(
      request,
      z.object({ client: z.string().regex(CLIENT_ID), design: z.string().regex(DESIGN_ID), slot: z.number().int().min(0).max(9), title: z.string().trim().max(60).optional() }),
    );
    if (!(await getClient(id))) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    const d = await getDesign(user, design);
    const img = await slotPicture(user, design, slot);
    if (!img) throw new HttpError(404, "not_found", "이 시안 그림을 찾을 수 없어요.");
    const proof = await addProof(id, title || d.title || "홍보물 시안", design, slot, img);
    const message = await addMessage(id, "promo", `${proof.title} 시안이 준비됐어요. 확인해 주세요.`, false, { proof: proof.id });
    return NextResponse.json({ ok: true, proof, message });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
    if (!appOpen(new Date(), user.role)) throw new HttpError(403, "forbidden", "아직 열지 않았어요.");
    const { id } = await readJson(request, z.object({ id: z.string().regex(PROOF_ID) }));
    const client = await appClient(user);
    if (!client) throw new HttpError(404, "not_found", "연결된 가게가 없어요.");
    const proof = await decideProof(client.id, id, "approved");
    if (!proof) throw new HttpError(409, "conflict", "이미 확정한 시안이에요.");
    const messages = [
      await addMessage(client.id, "owner", `${proof.title} 시안 좋아요.`, false, { proof: proof.id }),
      await addMessage(client.id, "promo", "확정했어요. 받은 홍보물에서 다운로드할 수 있어요.", false, { work: [`확정: ${proof.title}`] }),
    ];
    return NextResponse.json({ ok: true, proof, messages });
  } catch (err) {
    return handleRouteError(err);
  }
}
