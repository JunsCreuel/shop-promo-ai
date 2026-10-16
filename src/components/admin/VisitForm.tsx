"use client";

import { useState, type FormEvent } from "react";
import { VISIT_NOTE_FIELDS } from "@/lib/admin/labels";
import { VISIT_LIMITS } from "@/lib/admin/schemas";
import type { AdminVisitView } from "@/lib/admin/types";
import type { VisitNotes } from "@/lib/types/visit";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Textarea } from "@/components/ui/Textarea";
import { adminPaths, callApi } from "./api";

/** 가게 사진 고르기용 (id + 화면에 보일 이름) */
export interface PhotoChoice {
  id: string;
  label: string;
  note: string;
}

interface TodoDraft {
  key: number;
  id?: string;
  text: string;
  done: boolean;
}

type NoteKey = (typeof VISIT_NOTE_FIELDS)[number]["key"];

let nextKey = 1;
const todoDraft = (t: { id?: string; text: string; done: boolean }): TodoDraft => ({ key: nextKey++, ...t });

/**
 * 방문 기록 쓰기·고치기 폼.
 * visit 를 주면 고치기(PATCH), 없으면 새로 만들기(POST). 남긴 매니저·가게는 서버가 정한다.
 */
export function VisitForm({
  shopId,
  today,
  photos,
  visit,
  onDone,
  onCancel,
}: {
  shopId: string;
  today: string;
  photos: PhotoChoice[];
  visit?: AdminVisitView;
  onDone: (visit: AdminVisitView) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(visit?.date ?? today);
  const [nextVisitAt, setNextVisitAt] = useState(visit?.nextVisitAt ?? "");
  const [notes, setNotes] = useState(visit?.notes ?? "");
  const [visitNotes, setVisitNotes] = useState<Record<NoteKey, string>>(() => {
    const vn = visit?.visitNotes;
    return Object.fromEntries(VISIT_NOTE_FIELDS.map((f) => [f.key, vn?.[f.key] ?? ""])) as Record<NoteKey, string>;
  });
  // 그 사이 가게에서 지운 사진은 고를 수 없으므로 처음부터 뺀다 (남겨 두면 서버가 저장을 거절함)
  const [photosTaken, setPhotosTaken] = useState<VisitNotes["photosTaken"]>(() =>
    (visit?.visitNotes.photosTaken ?? []).filter((p) => photos.some((photo) => photo.id === p.id)),
  );
  const [todo, setTodo] = useState<TodoDraft[]>(() => (visit?.todo ?? []).map(todoDraft));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const idPrefix = visit ? `visit-${visit.id}` : "visit-new";

  function togglePhoto(photo: PhotoChoice, checked: boolean) {
    setPhotosTaken((list) => (checked ? [...list, { id: photo.id, note: photo.note }] : list.filter((p) => p.id !== photo.id)));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!date) {
      setError("방문한 날을 골라 주세요.");
      return;
    }
    if (nextVisitAt && nextVisitAt < date) {
      setError("다음 방문일은 방문한 날 뒤로 정해 주세요.");
      return;
    }
    setPending(true);
    setError(null);
    const body = {
      date,
      nextVisitAt: nextVisitAt || null,
      notes,
      visitNotes: { ...visitNotes, photosTaken },
      todo: todo.filter((t) => t.text.trim()).map(({ id, text, done }) => ({ ...(id ? { id } : {}), text, done })),
    };
    const res = visit
      ? await callApi<{ visit: AdminVisitView }>(adminPaths.visit(shopId, visit.id), "PATCH", body)
      : await callApi<{ visit: AdminVisitView }>(adminPaths.visits(shopId), "POST", body);
    setPending(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onDone(res.visit);
  }

  return (
    <form onSubmit={submit} className="space-y-5" aria-label={visit ? "방문 기록 고치기" : "새 방문 기록"}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="방문한 날" htmlFor={`${idPrefix}-date`} required>
          <Input id={`${idPrefix}-date`} type="date" value={date} max="2100-12-31" onChange={(e) => setDate(e.target.value)} required />
        </FormField>
        <FormField label="다음 방문 예정일" htmlFor={`${idPrefix}-next`} help="정하지 않았으면 비워 두세요.">
          <Input id={`${idPrefix}-next`} type="date" value={nextVisitAt} min={date} onChange={(e) => setNextVisitAt(e.target.value)} />
        </FormField>
      </div>

      <FormField label="방문 메모" htmlFor={`${idPrefix}-notes`} aside={`${notes.length} / ${VISIT_LIMITS.notes}`}>
        <Textarea
          id={`${idPrefix}-notes`}
          rows={4}
          maxLength={VISIT_LIMITS.notes}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="오늘 한 일, 원장님과 나눈 이야기를 자유롭게 적어 주세요."
        />
      </FormField>

      <fieldset className="space-y-4 rounded-2xl border border-line p-4">
        <legend className="px-1 text-[15px] font-semibold text-ink">월간 계획에 쓰는 메모</legend>
        <p className="text-sm text-muted">여기 적은 내용으로 AI 가 이번 달 콘텐츠 계획을 세워요. 없는 것은 비워 두세요.</p>
        {VISIT_NOTE_FIELDS.map((field) => (
          <FormField key={field.key} label={field.label} htmlFor={`${idPrefix}-${field.key}`}>
            <Textarea
              id={`${idPrefix}-${field.key}`}
              rows={2}
              maxLength={VISIT_LIMITS.noteField}
              value={visitNotes[field.key]}
              placeholder={field.placeholder}
              onChange={(e) => setVisitNotes((v) => ({ ...v, [field.key]: e.target.value }))}
            />
          </FormField>
        ))}

        <div className="space-y-2">
          <p className="text-[15px] font-semibold text-ink">이번에 찍어 등록한 사진</p>
          {photos.length === 0 ? (
            <p className="text-sm text-muted">가게에 등록된 사진이 없어요. 대신 수정하기 → 가게 정보에서 사진을 먼저 올려 주세요.</p>
          ) : (
            <ul className="space-y-2">
              {photos.map((photo) => {
                const chosen = photosTaken.find((p) => p.id === photo.id);
                return (
                  <li key={photo.id} className="rounded-xl bg-subtle px-3 py-2">
                    <Checkbox
                      id={`${idPrefix}-photo-${photo.id}`}
                      label={photo.label}
                      checked={Boolean(chosen)}
                      onChange={(e) => togglePhoto(photo, e.target.checked)}
                    />
                    {chosen && (
                      <Input
                        aria-label={`${photo.label} 사진 메모`}
                        className="mt-2"
                        maxLength={VISIT_LIMITS.photoNote}
                        value={chosen.note}
                        placeholder="어떤 장면인지 짧게"
                        onChange={(e) =>
                          setPhotosTaken((list) => list.map((p) => (p.id === photo.id ? { ...p, note: e.target.value } : p)))
                        }
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </fieldset>

      <div className="space-y-2">
        <p className="text-[15px] font-semibold text-ink">할 일</p>
        {todo.length === 0 && <p className="text-sm text-muted">아직 할 일이 없어요.</p>}
        <ul className="space-y-2">
          {todo.map((item, i) => (
            <li key={item.key} className="flex items-center gap-2">
              <input
                type="checkbox"
                aria-label={`할 일 ${i + 1} 끝남`}
                className="h-5 w-5 shrink-0 accent-brand-700"
                checked={item.done}
                onChange={(e) => setTodo((list) => list.map((t) => (t.key === item.key ? { ...t, done: e.target.checked } : t)))}
              />
              <Input
                aria-label={`할 일 ${i + 1}`}
                value={item.text}
                maxLength={VISIT_LIMITS.todoText}
                placeholder="예: 플레이스 대표 사진 교체"
                onChange={(e) => setTodo((list) => list.map((t) => (t.key === item.key ? { ...t, text: e.target.value } : t)))}
              />
              <button
                type="button"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-red-700"
                aria-label={`할 일 ${i + 1} 지우기`}
                onClick={() => setTodo((list) => list.filter((t) => t.key !== item.key))}
              >
                <Icon name="trash" className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
        {todo.length < VISIT_LIMITS.todoCount && (
          <Button variant="ghost" size="sm" onClick={() => setTodo((list) => [...list, todoDraft({ text: "", done: false })])}>
            <Icon name="plus" className="h-4 w-4" />할 일 추가
          </Button>
        )}
      </div>

      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          취소
        </Button>
        <Button type="submit" loading={pending}>
          {visit ? "고친 내용 저장" : "방문 기록 저장"}
        </Button>
      </div>
    </form>
  );
}
