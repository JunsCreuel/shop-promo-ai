import { NextResponse } from "next/server";
import { toContentShop } from "@/components/content/lib/contentShop";
import { createPostSchema, listPostsQuerySchema } from "@/components/content/lib/postSchemas";
import { assertCanWriteKind, buildPostContent, defaultTitle, toClientPost, verifyGeneration } from "@/components/content/server/posts";
import { assertCanAccessShop, assertCanEditShop, requireApiUser } from "@/lib/auth/guards";
import { triggeredByOf } from "@/lib/auth/roles";
import { createPost, listPosts } from "@/lib/db";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import type { NewPostInput } from "@/lib/types";

/**
 * 글 초안 목록·저장 (모듈 E). 글은 shops/{shopId}/posts/{id} 에 있다.
 *
 * GET  /api/posts?shopId=&kind=&limit=   → { ok: true, posts: ClientPost[] }
 *   - 가게 주인 또는 매니저 (assertCanAccessShop)
 * POST /api/posts  { shopId, kind, title?, generationId?, content } → { ok: true, post: ClientPost }
 *   - 가게 주인 또는 프리미엄 가게의 매니저 (assertCanEditShop)
 *   - 그 글 종류의 AI 기능을 이 요금제·이 사람이 쓸 수 있어야 함 (assertCanWriteKind)
 *   - content 는 종류별 zod 로 다시 검사하고, 캡션의 혜택·기간 블록은 서버가 조립한다
 *
 * 화면이 보낸 shopId 는 믿지 않는다: 언제나 로그인한 사람으로 그 가게를 다룰 수 있는지 먼저 확인한다.
 * 오류는 { ok: false, code, message } (handleRouteError).
 */

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const parsed = listPostsQuerySchema.safeParse(params);
    if (!parsed.success) throw new HttpError(400, "invalid_request", "요청 형식이 올바르지 않아요.");

    const shop = await assertCanAccessShop(user, parsed.data.shopId);
    const posts = await listPosts(shop.id, { kind: parsed.data.kind, limit: parsed.data.limit });
    const contentShop = toContentShop(shop);
    return NextResponse.json(
      { ok: true, posts: posts.map((p) => toClientPost(p, contentShop)) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, createPostSchema);
    const shop = await assertCanEditShop(user, body.shopId);
    await assertCanWriteKind(user, shop, body.kind);

    const generation = await verifyGeneration(shop.id, body.generationId, body.kind);
    const content = buildPostContent(body.kind, body.content, shop);
    // 리뷰 답글의 감정 분류는 화면 값보다 AI 생성 기록을 믿는다
    if (body.kind === "reviewReply" && generation) {
      const sentiment = (generation.output as { sentiment?: unknown } | null)?.sentiment;
      if (sentiment === "positive" || sentiment === "mixed" || sentiment === "negative") {
        (content as { sentiment: string }).sentiment = sentiment;
      }
    }

    const input = {
      kind: body.kind,
      status: "draft",
      title: body.title || defaultTitle(body.kind, content),
      generationId: generation?.id ?? null,
      createdByUid: user.uid,
      triggeredBy: triggeredByOf(user),
      content,
    } as NewPostInput;
    const post = await createPost(shop.id, input);
    return NextResponse.json({ ok: true, post: toClientPost(post, toContentShop(shop)) });
  } catch (err) {
    return handleRouteError(err);
  }
}
