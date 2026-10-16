import { NextResponse } from "next/server";
import { toContentShop } from "@/components/content/lib/contentShop";
import { idSchema, updatePostSchema } from "@/components/content/lib/postSchemas";
import { assertCanWriteKind, buildPostContent, defaultTitle, toClientPost } from "@/components/content/server/posts";
import { assertCanEditShop, requireApiUser } from "@/lib/auth/guards";
import { deletePost, getPost, updatePost } from "@/lib/db";
import { HttpError, assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import type { Post } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";

/**
 * 글 초안 하나 고치기·지우기 (모듈 E).
 *
 * PATCH  /api/posts/[postId]  { shopId, title?, status?, content? } → { ok: true, post }
 * DELETE /api/posts/[postId]?shopId=                               → { ok: true }
 *
 * - 가게 주인 또는 프리미엄 가게의 매니저만 (assertCanEditShop). 글은 그 가게 안에서만 찾는다
 *   (다른 가게의 글 id 를 넣어도 shops/{내 가게}/posts 에서 찾으므로 닿지 않는다).
 * - 내용 고치기는 그 글 종류의 기능이 요금제에 있어야 한다. 상태 바꾸기(올렸어요·보관)와 지우기는 요금제와 상관없이 된다.
 * - 불만 리뷰 답글은 원장님이 리뷰를 읽었다고 확인해야 "확인 완료·올렸어요"로 바꿀 수 있다 (engine-prompts.md P10).
 */

function parsePostId(raw: string): string {
  const parsed = idSchema.safeParse(raw);
  if (!parsed.success) throw new HttpError(404, "not_found", "글을 찾을 수 없어요.");
  return parsed.data;
}

async function loadPost(shopId: string, postId: string): Promise<Post> {
  const post = await getPost(shopId, postId);
  if (!post) throw new HttpError(404, "not_found", "글을 찾을 수 없어요.");
  return post;
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/posts/[postId]">) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, updatePostSchema);
    const postId = parsePostId((await ctx.params).postId);
    const shop = await assertCanEditShop(user, body.shopId);
    const current = await loadPost(shop.id, postId);

    const patch: Partial<Pick<Post, "status" | "title" | "postedAt" | "content">> = {};

    if (body.content !== undefined) {
      await assertCanWriteKind(user, shop, current.kind);
      const content = buildPostContent(current.kind, body.content, shop);
      // 서버만 정하는 값은 그대로 둔다 (리뷰 감정 분류, 이벤트로 옮긴 id)
      if (current.kind === "reviewReply") (content as typeof current.content).sentiment = current.content.sentiment;
      if (current.kind === "eventIdeas") (content as typeof current.content).createdEventId = current.content.createdEventId;
      patch.content = content;
    }

    if (body.title !== undefined) {
      patch.title = body.title || defaultTitle(current.kind, patch.content ?? current.content);
    }

    if (body.status !== undefined) {
      const content = (patch.content ?? current.content) as Post["content"];
      const publishing = body.status === "approved" || body.status === "posted";
      if (publishing && current.kind === "reviewReply") {
        const reply = content as Extract<Post, { kind: "reviewReply" }>["content"];
        if (reply.sentiment === "negative" && !reply.ownerReadConfirmed) {
          throw new HttpError(400, "invalid_request", "불만 리뷰는 리뷰 내용을 직접 읽고 확인한 뒤에 올릴 수 있어요.");
        }
        if (!reply.chosenText.trim()) throw new HttpError(400, "invalid_request", "올릴 답글을 먼저 골라 주세요.");
      }
      patch.status = body.status;
      if (body.status === "posted") patch.postedAt = current.postedAt ?? nowIso();
      if (body.status === "draft" || body.status === "approved") patch.postedAt = null;
    }

    const updated = await updatePost(shop.id, postId, patch);
    return NextResponse.json({ ok: true, post: toClientPost(updated, toContentShop(shop)) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/posts/[postId]">) {
  try {
    // 본문이 없는 요청이라 readJson 대신 직접 같은 사이트인지 확인한다 (CSRF)
    assertSameOrigin(request);
    const user = await requireApiUser();
    const postId = parsePostId((await ctx.params).postId);
    const shopId = idSchema.safeParse(new URL(request.url).searchParams.get("shopId"));
    if (!shopId.success) throw new HttpError(400, "invalid_request", "요청 형식이 올바르지 않아요.");

    const shop = await assertCanEditShop(user, shopId.data);
    await loadPost(shop.id, postId);
    await deletePost(shop.id, postId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
