import "server-only";
import { postSchema, type NewPostInput, type Post, type PostKind, type PostStatus } from "@/lib/types";
import { db } from "@/lib/firebase/admin";
import { nowIso } from "@/lib/utils/time";
import { postsCol } from "./collections";
import { omitKeys, parseWith, withoutUndefined } from "./parse";

/** shops/{shopId}/posts/{id} 저장소 (인스타·플레이스 글, 리뷰 답글, 이벤트 제안 초안) */

function toPost(shopId: string, id: string, data: unknown): Post {
  return parseWith(postSchema, { ...(data as object), id }, `shops/${shopId}/posts/${id}`);
}

export async function createPost(shopId: string, input: NewPostInput): Promise<Post> {
  const ref = postsCol(shopId).doc();
  const now = nowIso();
  const post = toPost(shopId, ref.id, { ...input, createdAt: now, updatedAt: now });
  await ref.set(omitKeys(post, ["id"]));
  return post;
}

export async function getPost(shopId: string, postId: string): Promise<Post | null> {
  const snap = await postsCol(shopId).doc(postId).get();
  return snap.exists ? toPost(shopId, snap.id, snap.data()) : null;
}

/** 최근 글 목록. kind 를 주면 그 종류만 (status 는 받아 온 뒤 거른다). */
export async function listPosts(
  shopId: string,
  options: { kind?: PostKind; status?: PostStatus; limit?: number } = {},
): Promise<Post[]> {
  const base = options.kind ? postsCol(shopId).where("kind", "==", options.kind) : postsCol(shopId);
  const snap = await base.orderBy("createdAt", "desc").limit(options.limit ?? 50).get();
  const posts = snap.docs.map((d) => toPost(shopId, d.id, d.data()));
  return options.status ? posts.filter((p) => p.status === options.status) : posts;
}

/**
 * 글 수정. 지금 문서와 합친 뒤 전체를 검사해서 저장한다.
 * content 를 바꿀 때는 content 객체 전체를 넘긴다 (kind 는 바꿀 수 없음).
 */
export async function updatePost(
  shopId: string,
  postId: string,
  patch: Partial<Pick<Post, "status" | "title" | "postedAt" | "content">>,
): Promise<Post> {
  const ref = postsCol(shopId).doc(postId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error(`[db] 글을 찾을 수 없어요: ${postId}`);
    const current = toPost(shopId, snap.id, snap.data());
    const merged = toPost(shopId, postId, { ...current, ...withoutUndefined(patch), kind: current.kind, updatedAt: nowIso() });
    tx.set(ref, omitKeys(merged, ["id"]));
    return merged;
  });
}

export async function deletePost(shopId: string, postId: string): Promise<void> {
  await postsCol(shopId).doc(postId).delete();
}
