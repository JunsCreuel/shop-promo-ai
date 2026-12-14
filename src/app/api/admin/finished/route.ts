import { NextResponse } from "next/server";
import sharp from "sharp";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, assertSameOrigin, handleRouteError } from "@/lib/http";
import { ASSET_BYTES } from "@/lib/clients/assetKinds";
import { BRIEF_ID } from "@/lib/clients/briefs";
import { getBrief } from "@/lib/clients/briefStore";
import { CLIENT_ID } from "@/lib/clients/clients";
import { sendProof } from "@/lib/clients/sendProof";

const TYPES: Readonly<Record<string, string>> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** POST form { client, brief, file } — 관리자: 디자이너가 마무리한 그림을 올려 사장님 앱으로 보낸다 (제작 중인 주문서만) */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireApiUser("manager");
    const form = await request.formData().catch(() => null);
    const client = String(form?.get("client") ?? "");
    const id = String(form?.get("brief") ?? "");
    const f = form?.get("file");
    if (!CLIENT_ID.test(client) || !BRIEF_ID.test(id) || !(f instanceof File)) throw new HttpError(400, "invalid_request", "올릴 그림을 다시 골라 주세요.");
    if (f.size > ASSET_BYTES) throw new HttpError(400, "invalid_request", "12MB 안의 그림 파일만 올릴 수 있어요.");
    const brief = await getBrief(client, id);
    if (!brief) throw new HttpError(404, "not_found", "주문서를 찾을 수 없어요.");
    if (brief.status !== "assigned") throw new HttpError(409, "conflict", "담당자에게 전달한 주문서만 보낼 수 있어요.");
    const buf = Buffer.from(await f.arrayBuffer());
    const type = TYPES[(await sharp(buf).metadata().catch(() => null))?.format ?? ""];
    if (!type) throw new HttpError(400, "invalid_request", "JPG · PNG · WEBP 그림만 올릴 수 있어요.");
    const { proof } = await sendProof(client, { title: brief.summary?.title ?? "홍보물", img: { buf, type }, brief });
    return NextResponse.json({ ok: true, proof });
  } catch (err) {
    return handleRouteError(err);
  }
}
