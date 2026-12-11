import { NextResponse } from "next/server";
import { HttpError, assertSameOrigin, handleRouteError } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { appCaller } from "@/lib/app/device";
import { regOpen } from "@/lib/clients/app";
import { ASSET_BYTES } from "@/lib/clients/assetKinds";
import { addAsset } from "@/lib/clients/assets";
import { BRIEF_ID } from "@/lib/clients/briefs";
import { addBriefPhoto, getBrief } from "@/lib/clients/briefStore";
import { addMessage } from "@/lib/clients/store";

/**
 * POST form { file, brief? } — 사장님 앱에서 사진 한 장 보내기 (기기 열쇠).
 * 사진은 그 가게의 "가게 사진"(clients/{id}/assets)에 모이고, 대화에 사진 말풍선 · 또는 정리 중인 주문서에 붙는다.
 * 개인정보처리방침 시행일(REG_FROM) 전에는 받지 않음 (관리자 미리 보기는 바로). 가게마다 하루 30장.
 */
const DAY = 24 * 60 * 60;

export async function POST(request: Request) {
  try {
    // 웹 관리자 미리 보기(로그인 쿠키)로 올 때는 우리 화면에서 보낸 것만
    if (!/^Bearer\s/i.test(request.headers.get("authorization") ?? "")) assertSameOrigin(request);
    const { user, client } = await appCaller(request);
    if (user.role !== "manager" && !regOpen(new Date()))
      throw new HttpError(403, "forbidden", "사진 보내기는 12월 16일부터 열려요.");
    const form = await request.formData().catch(() => null);
    const f = form?.get("file");
    const briefId = String(form?.get("brief") ?? "");
    if (!(f instanceof File) || !f.type.startsWith("image/") || f.size > ASSET_BYTES)
      throw new HttpError(400, "invalid_request", "12MB 안의 사진만 보낼 수 있어요.");
    if (!(await rateLimit(`appPhoto:${client.id}`, 30, DAY)).ok)
      throw new HttpError(429, "quota_exceeded", "오늘은 사진을 더 보낼 수 없어요.");
    const brief = briefId
      ? BRIEF_ID.test(briefId)
        ? await getBrief(client.id, briefId)
        : null
      : null;
    if (briefId && brief?.status !== "talking")
      throw new HttpError(409, "conflict", "이미 맡긴 주문서예요.");
    const asset = await addAsset(client.id, "photo", Buffer.from(await f.arrayBuffer())).catch(
      () => {
        throw new HttpError(
          400,
          "invalid_request",
          "사진을 읽지 못했어요. 다른 사진으로 보내 주세요.",
        );
      },
    );
    if (!asset)
      throw new HttpError(409, "conflict", "사진을 더 보낼 수 없어요. 담당자에게 말씀해 주세요.");
    if (brief) return NextResponse.json({ ok: true, brief: await addBriefPhoto(brief, asset.id) });
    const message = await addMessage(client.id, "owner", "사진을 보냈어요.", false, {
      photo: asset.id,
    });
    return NextResponse.json({ ok: true, messages: [message] });
  } catch (err) {
    return handleRouteError(err);
  }
}
