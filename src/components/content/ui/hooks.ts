"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui";
import type { AiResult, QuotaRemaining } from "@/lib/ai/types";
import type { FeatureId, PostKind } from "@/lib/types";
import { findQuotaItem } from "@/lib/types/api";
import { callAi, createPostRequest, fetchQuota, updatePostRequest, type AiPath } from "../api";
import type { ContentInputOf } from "../lib/postSchemas";
import type { ClientPost } from "../lib/types";

/** AI 실패 모양 */
export type AiFailure = Extract<AiResult<unknown>, { ok: false }>;
export type AiSuccess<T> = Extract<AiResult<T>, { ok: true }>;

/**
 * 이번 달 남은 횟수. 서버가 처음 값을 주고, AI 를 부를 때마다 응답의 remaining 으로 바꾼다.
 * 처음 값이 없으면(준비 중) GET /api/ai/quota 를 한 번 불러 본다.
 */
export function useQuota(shopId: string, feature: FeatureId, actor: "owner" | "manager", initial: QuotaRemaining | null) {
  const [quota, setQuota] = useState<QuotaRemaining | null>(initial);

  useEffect(() => {
    if (initial) return;
    let alive = true;
    fetchQuota(shopId).then((summary) => {
      if (alive && summary) setQuota(findQuotaItem(summary, feature, actor));
    });
    return () => {
      alive = false;
    };
  }, [shopId, feature, actor, initial]);

  const updateFrom = useCallback((result: { remaining: QuotaRemaining | null }) => {
    if (result.remaining && result.remaining.feature === feature) setQuota(result.remaining);
  }, [feature]);

  return { quota, updateFrom };
}

/** AI API 한 번 부르기 (두 번 누르기 막기, 실패 보관) */
export function useAiCall<T>(path: AiPath) {
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<AiFailure | null>(null);

  const run = useCallback(
    async (body: unknown): Promise<AiResult<T>> => {
      setLoading(true);
      setFailure(null);
      const result = await callAi<T>(path, body);
      setLoading(false);
      if (!result.ok) setFailure(result);
      return result;
    },
    [path],
  );

  return { loading, failure, run, clearFailure: () => setFailure(null) };
}

/** 글 목록 상태 (저장하면 위에 올리고, 지우면 뺀다) */
export function usePostList<P extends ClientPost>(initial: P[]) {
  const [posts, setPosts] = useState<P[]>(initial);
  const upsert = useCallback((post: P) => {
    setPosts((list) => [post, ...list.filter((p) => p.id !== post.id)]);
  }, []);
  const replace = useCallback((post: P) => {
    setPosts((list) => list.map((p) => (p.id === post.id ? post : p)));
  }, []);
  const remove = useCallback((id: string) => {
    setPosts((list) => list.filter((p) => p.id !== id));
  }, []);
  return { posts, upsert, replace, remove };
}

/**
 * 초안 저장. 처음이면 새로 만들고(POST), 이미 저장한 글이면 고친다(PATCH).
 * AI 가 초안을 이미 저장해 돌려준 경우(postId)도 같은 글을 고친다.
 */
export function useDraftSaver<K extends PostKind>(
  shopId: string,
  kind: K,
  onSaved: (post: ClientPost) => void,
  /** "고치기"로 불러온 초안이면 그 id */
  initialPostId: string | null = null,
) {
  const toast = useToast();
  const [postId, setPostId] = useState<string | null>(initialPostId);
  const [saving, setSaving] = useState(false);

  const save = useCallback(
    async (content: ContentInputOf<K>, generationId: string | null): Promise<ClientPost | null> => {
      setSaving(true);
      const create = () => createPostRequest({ shopId, kind, generationId, content } as Parameters<typeof createPostRequest>[0]);
      let result = postId ? await updatePostRequest(postId, { shopId, content }) : await create();
      // 고치던 초안을 목록에서 지웠으면 새 초안으로 저장한다
      if (!result.ok && postId && result.code === "not_found") result = await create();
      setSaving(false);
      if (!result.ok) {
        toast.show(result.message, "error");
        return null;
      }
      setPostId(result.post.id);
      onSaved(result.post);
      toast.show("초안을 저장했어요", "success");
      return result.post;
    },
    [postId, shopId, kind, onSaved, toast],
  );

  return { postId, setPostId, saving, save };
}
