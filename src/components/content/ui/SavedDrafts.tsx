"use client";

import { DraftList } from "./DraftList";
import { usePostList } from "./hooks";
import type { ClientPost } from "../lib/types";

/** 편집 칸 없이 저장한 초안만 보여 줄 때 (요금제가 바뀌었거나 한눈에 보기 화면) */
export function SavedDrafts({
  shopId,
  initialPosts,
  canEdit,
  title,
  emptyText,
  showKind,
}: {
  shopId: string;
  initialPosts: ClientPost[];
  canEdit: boolean;
  title?: string;
  emptyText?: string;
  showKind?: boolean;
}) {
  const list = usePostList(initialPosts);
  return (
    <DraftList
      shopId={shopId}
      posts={list.posts}
      canEdit={canEdit}
      onChanged={list.replace}
      onRemoved={list.remove}
      title={title}
      emptyText={emptyText}
      showKind={showKind}
    />
  );
}
