"use client";

import { useState } from "react";
import { Badge, Button, Card, Icon, Modal, useToast } from "@/components/ui";
import { formatKoreanDate } from "@/lib/utils/time";
import { deletePostRequest, updatePostRequest } from "../api";
import { POST_KIND_SHORT_LABELS, POST_STATUS_LABELS } from "../lib/labels";
import type { ClientPost } from "../lib/types";
import { DraftPreview } from "./DraftPreview";

/**
 * 저장한 초안 목록. 펼치면 붙여 넣을 글과 복사 버튼, "올렸어요" 표시, 지우기.
 * 자동으로 올리지 않는다 — 원장님이 확인하고 직접 붙여 넣는다.
 */
export function DraftList({
  shopId,
  posts,
  canEdit,
  onChanged,
  onRemoved,
  onEdit,
  title = "저장한 초안",
  emptyText = "아직 저장한 초안이 없어요.",
  showKind = false,
}: {
  shopId: string;
  posts: ClientPost[];
  /** 고치기·지우기·상태 바꾸기를 보여 줄지 (서버도 다시 확인한다) */
  canEdit: boolean;
  onChanged: (post: ClientPost) => void;
  onRemoved: (id: string) => void;
  /** 있으면 "고치기" 버튼 → 위 편집 칸으로 불러온다 */
  onEdit?: (post: ClientPost) => void;
  title?: string;
  emptyText?: string;
  showKind?: boolean;
}) {
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ClientPost | null>(null);

  async function setStatus(post: ClientPost, status: "posted" | "draft") {
    setBusyId(post.id);
    const result = await updatePostRequest(post.id, { shopId, status });
    setBusyId(null);
    if (!result.ok) return toast.show(result.message, "error");
    onChanged(result.post);
    toast.show(status === "posted" ? "올렸어요로 표시했어요" : "초안으로 되돌렸어요", "success");
  }

  async function remove(post: ClientPost) {
    setBusyId(post.id);
    const result = await deletePostRequest(post.id, shopId);
    setBusyId(null);
    setConfirmDelete(null);
    if (!result.ok) return toast.show(result.message, "error");
    onRemoved(post.id);
    toast.show("초안을 지웠어요", "success");
  }

  return (
    <Card title={title} description="펼쳐서 복사하고, 올린 글은 '올렸어요'로 표시해 두세요." flush>
      {posts.length === 0 ? (
        <p className="px-5 pb-5 text-[15px] text-muted">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-line border-t border-line" data-testid="draft-list">
          {posts.map((post) => {
            const open = openId === post.id;
            return (
              <li key={post.id} data-testid="draft-item">
                <button
                  type="button"
                  className="flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left hover:bg-subtle/60"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : post.id)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-ink">{post.title || POST_KIND_SHORT_LABELS[post.kind]}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      {showKind && <span>{POST_KIND_SHORT_LABELS[post.kind]} ·</span>}
                      <span>{formatKoreanDate(post.createdAt)}</span>
                      {post.triggeredBy === "manager" && <Badge tone="info">매니저 작성</Badge>}
                    </span>
                  </span>
                  <Badge tone={post.status === "posted" ? "success" : post.status === "archived" ? "neutral" : "brand"}>
                    {POST_STATUS_LABELS[post.status]}
                  </Badge>
                  <Icon name="chevronRight" className={`h-4 w-4 shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`} />
                </button>
                {open && (
                  <div className="space-y-4 px-5 pb-5">
                    <DraftPreview post={post} />
                    {canEdit && (
                      <div className="flex flex-wrap gap-2">
                        {post.status !== "posted" ? (
                          <Button variant="secondary" loading={busyId === post.id} onClick={() => setStatus(post, "posted")}>
                            <Icon name="check" className="h-4 w-4" />
                            올렸어요
                          </Button>
                        ) : (
                          <Button variant="secondary" loading={busyId === post.id} onClick={() => setStatus(post, "draft")}>
                            초안으로 되돌리기
                          </Button>
                        )}
                        {onEdit && (
                          <Button variant="secondary" onClick={() => onEdit(post)}>
                            <Icon name="edit" className="h-4 w-4" />
                            고치기
                          </Button>
                        )}
                        <Button variant="ghost" className="text-red-700" onClick={() => setConfirmDelete(post)}>
                          <Icon name="trash" className="h-4 w-4" />
                          지우기
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Modal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title="이 초안을 지울까요?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmDelete(null)}>
              취소
            </Button>
            <Button variant="danger" loading={busyId === confirmDelete?.id} onClick={() => confirmDelete && remove(confirmDelete)}>
              지우기
            </Button>
          </div>
        }
      >
        <p className="text-[15px] text-muted">지운 초안은 되살릴 수 없어요. 이미 인스타그램·플레이스에 올린 글은 그대로 남아 있어요.</p>
      </Modal>
    </Card>
  );
}
