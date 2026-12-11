import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, assertSameOrigin, handleRouteError } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { webRegOpen } from "@/lib/clients/app";
import { ASSET_BYTES } from "@/lib/clients/assetKinds";
import { addAsset } from "@/lib/clients/assets";
import { clientOfOwner } from "@/lib/clients/store";

/** POST form { file, kind: photo | logo } — 내 가게 사진 · 로고 올리기 (담당자 가게 화면 "로고 · 가게 사진"과 같은 자리). 하루 30장 */
const DAY = 24 * 60 * 60;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    if (!webRegOpen(new Date(), user.role))
      throw new HttpError(403, "forbidden", "가게 등록은 아직 열리지 않았어요.");
    const shop = await clientOfOwner(user.uid);
    if (!shop) throw new HttpError(404, "not_found", "등록한 가게가 없어요.");
    const form = await request.formData().catch(() => null);
    const f = form?.get("file");
    const kind = form?.get("kind") === "logo" ? "logo" : "photo";
    if (!(f instanceof File) || !f.type.startsWith("image/") || f.size > ASSET_BYTES)
      throw new HttpError(400, "invalid_request", "12MB 안의 사진만 올릴 수 있어요.");
    if (!(await rateLimit(`webAsset:${shop.id}`, 30, DAY)).ok)
      throw new HttpError(429, "quota_exceeded", "오늘은 사진을 더 올릴 수 없어요.");
    const asset = await addAsset(shop.id, kind, Buffer.from(await f.arrayBuffer())).catch(() => {
      throw new HttpError(
        400,
        "invalid_request",
        "사진을 읽지 못했어요. 다른 사진으로 올려 주세요.",
      );
    });
    if (!asset) throw new HttpError(409, "conflict", "더 올릴 수 없어요.");
    return NextResponse.json({ ok: true, asset });
  } catch (err) {
    return handleRouteError(err);
  }
}
