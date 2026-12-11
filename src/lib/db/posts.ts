import "server-only";
import { postSchema, type Post, type PostKind, type PostStatus } from "@/lib/types";
import { postsCol } from "./collections";
import { parseWith } from "./parse";

/** shops/{shopId}/posts/{id} 저장소 (인스타·플레이스 글, 리뷰 답글, 이벤트 제안 초안) */

function toPost(shopId: string, id: string, data: unknown): Post {
  return parseWith(postSchema, { ...(data as object), id }, `shops/${shopId}/posts/${id}`);
}

/** 최근 글 목록. kind 를 주면 그 종류만 (status 는 받아 온 뒤 거른다). */
export async function listPosts(
  shopId: string,
  options: { kind?: PostKind; status?: PostStatus; limit?: number } = {},
): Promise<Post[]> {
  const base = options.kind ? postsCol(shopId).where("kind", "==", options.kind) : postsCol(shopId);
  const snap = await base
    .orderBy("createdAt", "desc")
    .limit(options.limit ?? 50)
    .get();
  const posts = snap.docs.map((d) => toPost(shopId, d.id, d.data()));
  return options.status ? posts.filter((p) => p.status === options.status) : posts;
}
