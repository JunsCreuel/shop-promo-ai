import { Readable } from "node:stream";
import { HttpError, handleRouteError } from "@/lib/http";
import { byteRange } from "@/lib/reviews/range";
import { reviewVideo } from "@/lib/reviews/store";

/** GET /api/review/{token}/video — 검토용 영상. 아이폰은 Range 로 나눠 받아야 재생한다 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const video = await reviewVideo((await params).token);
    if (!video) throw new HttpError(404, "not_found", "영상을 찾을 수 없어요.");
    const { size } = video;
    const asked = request.headers.get("range");
    const part = byteRange(asked, size);
    const headers: Record<string, string> = { "content-type": "video/mp4", "accept-ranges": "bytes", "cache-control": "private, max-age=3600", "x-robots-tag": "noindex" };
    if (!part) return new Response(null, { status: 416, headers: { ...headers, "content-range": `bytes */${size}` } });
    const { start, end } = part;
    const body = Readable.toWeb(video.read(start, end) as Readable) as ReadableStream;
    return new Response(body, { status: asked ? 206 : 200, headers: { ...headers, "content-length": String(end - start + 1), ...(asked ? { "content-range": `bytes ${start}-${end}/${size}` } : {}) } });
  } catch (err) {
    return handleRouteError(err);
  }
}
