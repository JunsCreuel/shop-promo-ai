import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { CLIENT_ID } from "@/lib/clients/clients";
import { getClient } from "@/lib/clients/store";
import { ASSET_BYTES, ASSET_ID, ASSET_MAX } from "@/lib/clients/assetKinds";
import { addAsset, deleteAsset } from "@/lib/clients/assets";

/**
 * 관리 가게 자료 (관리자만).
 * POST form { client, kind: logo|photo, file } = 로고 · 가게 사진 한 장 올리기 · DELETE { client, id } = 지우기
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireApiUser("manager");
    const form = await request.formData().catch(() => null);
    const client = String(form?.get("client") ?? "");
    const kind = form?.get("kind");
    const f = form?.get("file");
    if (!CLIENT_ID.test(client) || (kind !== "logo" && kind !== "photo") || !(f instanceof File))
      throw new HttpError(400, "invalid_request", "올릴 그림을 다시 골라 주세요.");
    if (!f.type.startsWith("image/") || f.size > ASSET_BYTES)
      throw new HttpError(400, "invalid_request", "12MB 안의 그림 파일만 올릴 수 있어요.");
    if (!(await getClient(client))) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    const row = await addAsset(client, kind, Buffer.from(await f.arrayBuffer())).catch(
      (e: unknown) => {
        console.warn(
          "[clients/assets] 올리기 실패",
          e instanceof Error ? e.message.slice(0, 120) : "",
        );
        throw new HttpError(
          400,
          "invalid_request",
          "그림을 읽지 못했어요. 다른 파일로 올려 주세요.",
        );
      },
    );
    if (!row)
      throw new HttpError(
        409,
        "conflict",
        `${kind === "logo" ? "로고" : "가게 사진"}는 ${ASSET_MAX[kind]}개까지 올릴 수 있어요.`,
      );
    return NextResponse.json({ ok: true, asset: row });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    await requireApiUser("manager");
    const { client, id } = await readJson(
      request,
      z.object({ client: z.string().regex(CLIENT_ID), id: z.string().regex(ASSET_ID) }),
    );
    if (!(await deleteAsset(client, id)))
      throw new HttpError(404, "not_found", "이미 지운 그림이에요.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
