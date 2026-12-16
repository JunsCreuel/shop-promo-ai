import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, assertSameOrigin, handleRouteError } from "@/lib/http";
import { VIDEO_BYTES, WORK_ID, metaSchema } from "@/lib/reviews/review";
import { addReview, reviewNews } from "@/lib/reviews/store";

/**
 * 관리자: 릴스 시안의 검토 링크.
 * POST form { meta(JSON), video(MP4) } = 링크 하나 만들기 · GET ?works=id,id = 그 홍보 건들에 온 답 (30개까지)
 */
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireApiUser("manager");
    if (Number(request.headers.get("content-length")) > VIDEO_BYTES + 1_500_000) throw new HttpError(413, "invalid_request", "영상이 너무 커요. 길이를 줄여 주세요.");
    const form = await request.formData().catch(() => null);
    const meta = metaSchema.safeParse(parse(form?.get("meta")));
    const file = form?.get("video");
    if (file instanceof File && file.size > VIDEO_BYTES) throw new HttpError(413, "invalid_request", "영상이 너무 커요. 길이를 줄여 주세요.");
    if (!meta.success || !(file instanceof File)) throw new HttpError(400, "invalid_request", "시안을 읽지 못했어요. 다시 눌러 주세요.");
    const video = Buffer.from(await file.arrayBuffer());
    if (video.subarray(4, 8).toString("latin1") !== "ftyp") throw new HttpError(400, "invalid_request", "영상 파일이 아니에요.");
    return NextResponse.json({ ok: true, token: await addReview(meta.data, video) });
  } catch (err) {
    return handleRouteError(err);
  }
}
function parse(v: unknown): unknown {
  try {
    return typeof v === "string" ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    await requireApiUser("manager");
    const works = (new URL(request.url).searchParams.get("works") ?? "").split(",").filter((w) => WORK_ID.test(w));
    return NextResponse.json({ ok: true, news: await reviewNews(works.slice(0, 30)) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return handleRouteError(err);
  }
}
