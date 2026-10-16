"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { relativeDay, shortDate } from "@/lib/admin/dates";
import { VISIT_NOTE_FIELDS } from "@/lib/admin/labels";
import type { AdminVisitView } from "@/lib/admin/types";
import { formatKoreanDate } from "@/lib/utils/time";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { adminPaths, callApi } from "./api";
import { VisitForm, type PhotoChoice } from "./VisitForm";

/**
 * 방문 기록 목록 + 쓰기·고치기·지우기 + 할 일 체크.
 * canWrite = 프리미엄 가게 (서버도 같은 규칙으로 다시 막는다). 지우기는 잘못 남긴 기록 정리용이라 늘 된다.
 */
export function VisitsManager({
  shopId,
  canWrite,
  initialVisits,
  photos,
  today,
}: {
  shopId: string;
  canWrite: boolean;
  initialVisits: AdminVisitView[];
  photos: PhotoChoice[];
  today: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [visits, setVisits] = useState(initialVisits);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminVisitView | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const sortVisits = (list: AdminVisitView[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));

  function saved(visit: AdminVisitView, message: string) {
    setVisits((list) => sortVisits([visit, ...list.filter((v) => v.id !== visit.id)]));
    setAdding(false);
    setEditingId(null);
    toast.show(message, "success");
    router.refresh();
  }

  async function toggleTodo(visit: AdminVisitView, todoId: string, done: boolean) {
    const todo = visit.todo.map((t) => (t.id === todoId ? { ...t, done } : t));
    setVisits((list) => list.map((v) => (v.id === visit.id ? { ...v, todo } : v)));
    const res = await callApi<{ visit: AdminVisitView }>(adminPaths.visit(shopId, visit.id), "PATCH", { todo });
    if (!res.ok) {
      setVisits((list) => list.map((v) => (v.id === visit.id ? visit : v)));
      toast.show(res.message, "error");
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletePending(true);
    const res = await callApi(adminPaths.visit(shopId, deleting.id), "DELETE");
    setDeletePending(false);
    if (!res.ok) {
      toast.show(res.message, "error");
      return;
    }
    setVisits((list) => list.filter((v) => v.id !== deleting.id));
    setDeleting(null);
    toast.show("방문 기록을 지웠어요", "success");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {!canWrite && (
        <Notice tone="info" title="방문 기록은 프리미엄 가게에서만 남길 수 있어요">
          예전에 남긴 기록은 볼 수 있고, 잘못 남긴 기록은 지울 수 있어요.
        </Notice>
      )}

      {canWrite && !adding && (
        <Button onClick={() => setAdding(true)} block className="sm:w-auto">
          <Icon name="plus" className="h-5 w-5" />
          방문 기록 추가
        </Button>
      )}
      {adding && (
        <Card title="새 방문 기록">
          <VisitForm
            shopId={shopId}
            today={today}
            photos={photos}
            onDone={(v) => saved(v, "방문 기록을 남겼어요")}
            onCancel={() => setAdding(false)}
          />
        </Card>
      )}

      {visits.length === 0 && !adding ? (
        <EmptyState icon="calendar" title="아직 방문 기록이 없어요" description="매장에 다녀온 뒤 메모와 할 일, 다음 방문일을 남겨 주세요." />
      ) : (
        <ul className="space-y-4" aria-label="방문 기록">
          {visits.map((visit) => (
            <li key={visit.id} data-testid="visit-item">
              {editingId === visit.id ? (
                <Card title={`${formatKoreanDate(visit.date)} 방문 고치기`}>
                  <VisitForm
                    shopId={shopId}
                    today={today}
                    photos={photos}
                    visit={visit}
                    onDone={(v) => saved(v, "고친 내용을 저장했어요")}
                    onCancel={() => setEditingId(null)}
                  />
                </Card>
              ) : (
                <VisitCard
                  visit={visit}
                  today={today}
                  photos={photos}
                  canWrite={canWrite}
                  onEdit={() => setEditingId(visit.id)}
                  onDelete={() => setDeleting(visit)}
                  onToggleTodo={(todoId, done) => toggleTodo(visit, todoId, done)}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="방문 기록을 지울까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)} disabled={deletePending}>
              취소
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={deletePending}>
              지우기
            </Button>
          </>
        }
      >
        <p className="text-[15px]">
          {deleting ? formatKoreanDate(deleting.date) : ""} 방문 기록과 할 일이 모두 지워져요. 되돌릴 수 없어요.
        </p>
      </Modal>
    </div>
  );
}

function VisitCard({
  visit,
  today,
  photos,
  canWrite,
  onEdit,
  onDelete,
  onToggleTodo,
}: {
  visit: AdminVisitView;
  today: string;
  photos: PhotoChoice[];
  canWrite: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onToggleTodo: (todoId: string, done: boolean) => void;
}) {
  const filledNotes = VISIT_NOTE_FIELDS.filter((f) => visit.visitNotes[f.key].trim());
  const photoLabel = (id: string) => photos.find((p) => p.id === id)?.label ?? "지금은 없는 사진";

  return (
    <Card
      title={`${formatKoreanDate(visit.date)} 방문`}
      description={visit.managerName ? `${visit.managerName} 매니저` : undefined}
      actions={
        <div className="flex gap-1">
          {canWrite && (
            <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`${visit.date} 방문 기록 고치기`}>
              <Icon name="edit" className="h-4 w-4" />
              고치기
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onDelete} aria-label={`${visit.date} 방문 기록 지우기`} className="text-red-700">
            <Icon name="trash" className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">지우기</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-[15px]">
        {visit.nextVisitAt && (
          <p className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-brand-900">
            <Icon name="calendar" className="h-5 w-5 shrink-0" />
            다음 방문 {shortDate(visit.nextVisitAt, today)} ({relativeDay(visit.nextVisitAt, today)})
          </p>
        )}
        {visit.notes && <p className="whitespace-pre-line leading-relaxed">{visit.notes}</p>}

        {visit.todo.length > 0 && (
          <div>
            <p className="text-sm font-semibold text-muted">할 일</p>
            <ul className="mt-1 space-y-1">
              {visit.todo.map((t) => (
                <li key={t.id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 accent-brand-700"
                      checked={t.done}
                      disabled={!canWrite}
                      onChange={(e) => onToggleTodo(t.id, e.target.checked)}
                    />
                    <span className={t.done ? "text-muted line-through" : "text-ink"}>{t.text}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(filledNotes.length > 0 || visit.visitNotes.photosTaken.length > 0) && (
          <details className="rounded-xl border border-line px-3 py-2">
            <summary className="cursor-pointer py-1 text-sm font-semibold text-ink">월간 계획용 메모 보기</summary>
            <dl className="mt-2 space-y-2 text-sm">
              {filledNotes.map((f) => (
                <div key={f.key}>
                  <dt className="text-muted">{f.label}</dt>
                  <dd className="whitespace-pre-line">{visit.visitNotes[f.key]}</dd>
                </div>
              ))}
              {visit.visitNotes.photosTaken.length > 0 && (
                <div>
                  <dt className="text-muted">찍은 사진</dt>
                  <dd>
                    <ul className="list-disc pl-5">
                      {visit.visitNotes.photosTaken.map((p) => (
                        <li key={p.id}>
                          {photoLabel(p.id)}
                          {p.note && ` — ${p.note}`}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>
          </details>
        )}
      </div>
    </Card>
  );
}
