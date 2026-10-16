"use client";

import { useState } from "react";
import { Button, FormField, Input, Select, Textarea, useToast } from "@/components/ui";
import type { ClientBannerEntry } from "@/lib/banner/clientData";
import { noticeFormSchema } from "@/lib/banner/schemas";
import { NOTICE_KINDS, NOTICE_TEXT_MAX_CHARS } from "@/lib/banner/spec";
import { graphemeLength } from "@/lib/banner/text";
import { formatKoreanDate } from "@/lib/utils/time";
import { cn } from "@/lib/utils/cn";
import { saveBannerCopy } from "./api";

export const NEW_NOTICE = "new";
/** 저장된 공지는 최근 것부터 이만큼만 보여 준다 */
const MAX_LISTED_NOTICES = 6;

/**
 * 2단계(공지): 저장된 공지 고르기 또는 새 공지 쓰기.
 * 공지 내용을 먼저 확정(저장)해야 AI 문구를 만들 수 있다 (engine-prompts.md P3: "공지 입력이 확정된 뒤에만").
 */
export function NoticePanel({
  shopId,
  notices,
  selectedId,
  canEdit,
  onSelect,
  onSaved,
}: {
  shopId: string;
  notices: ClientBannerEntry[];
  selectedId: string;
  canEdit: boolean;
  onSelect: (id: string) => void;
  onSaved: (entry: ClientBannerEntry, contentChanged: boolean) => void;
}) {
  const selected = notices.find((n) => n.targetId === selectedId) ?? null;
  return (
    <div className="space-y-4">
      {notices.length > 0 && (
        <div className="space-y-2">
          <p className="text-[15px] font-semibold">저장된 공지</p>
          <div className="flex flex-wrap gap-2">
            {notices.slice(0, MAX_LISTED_NOTICES).map((n) => (
              <button
                key={n.targetId}
                type="button"
                onClick={() => onSelect(n.targetId)}
                aria-pressed={n.targetId === selectedId}
                className={cn(
                  "min-h-11 rounded-xl border px-3 py-2 text-left text-sm",
                  n.targetId === selectedId ? "border-brand-600 bg-brand-50 font-semibold text-brand-800" : "border-line bg-surface hover:bg-subtle",
                )}
              >
                <span className="block">
                  {n.notice?.kind ?? "공지"}
                  {n.notice?.startDate ? ` · ${formatKoreanDate(n.notice.startDate).replace(/^\d+년 /, "")}` : ""}
                </span>
                <span className="block max-w-[11rem] truncate text-xs font-normal text-muted">{n.notice?.text}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSelect(NEW_NOTICE)}
              aria-pressed={selectedId === NEW_NOTICE}
              className={cn(
                "min-h-11 rounded-xl border border-dashed px-3 py-2 text-sm",
                selectedId === NEW_NOTICE ? "border-brand-600 bg-brand-50 font-semibold text-brand-800" : "border-line bg-surface hover:bg-subtle",
              )}
            >
              + 새 공지
            </button>
          </div>
        </div>
      )}
      {/* key: 고른 공지가 바뀌면 입력 칸을 새로 채운다 */}
      <NoticeForm key={selected?.targetId ?? NEW_NOTICE} shopId={shopId} entry={selected} canEdit={canEdit} onSaved={onSaved} />
    </div>
  );
}

function NoticeForm({
  shopId,
  entry,
  canEdit,
  onSaved,
}: {
  shopId: string;
  entry: ClientBannerEntry | null;
  canEdit: boolean;
  onSaved: (entry: ClientBannerEntry, contentChanged: boolean) => void;
}) {
  const toast = useToast();
  const initial = entry?.notice;
  const [kind, setKind] = useState<string>(initial?.kind ?? NOTICE_KINDS[0]);
  const [text, setText] = useState(initial?.text ?? "");
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const changed =
    !initial || initial.kind !== kind || initial.text !== text.trim() || (initial.startDate ?? "") !== startDate || (initial.endDate ?? "") !== endDate;
  const length = graphemeLength(text.trim());

  async function confirm() {
    setError(null);
    const parsed = noticeFormSchema.safeParse({ kind, text, startDate: startDate || null, endDate: endDate || null });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "입력값을 다시 확인해 주세요.");
      return;
    }
    setBusy(true);
    // 공지 내용이 바뀌면 예전 문구는 맞지 않을 수 있어서 비운다 (다시 만들기)
    const res = await saveBannerCopy({
      shopId,
      bannerType: "notice",
      targetId: entry?.targetId,
      photoId: entry?.photoId ?? "",
      notice: parsed.data,
      sizes: {},
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    toast.show(entry ? "공지 내용을 바꿨어요" : "공지를 저장했어요", "success");
    onSaved(res.entry, true);
  }

  return (
    <div className="space-y-4">
      <FormField label="공지 종류" htmlFor="notice-kind">
        <Select id="notice-kind" value={kind} onChange={(e) => setKind(e.target.value)} options={NOTICE_KINDS.map((k) => ({ value: k, label: k }))} />
      </FormField>
      <FormField
        label="공지 내용"
        htmlFor="notice-text"
        required
        aside={
          <span className={length > NOTICE_TEXT_MAX_CHARS ? "text-red-600" : undefined}>
            {length}/{NOTICE_TEXT_MAX_CHARS}
          </span>
        }
        help="배너에 그대로 들어가요. 예: 10월 마지막 주 월요일은 쉬어 갑니다."
      >
        <Textarea id="notice-text" rows={3} value={text} maxLength={NOTICE_TEXT_MAX_CHARS + 40} onChange={(e) => setText(e.target.value)} />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="시작하는 날" htmlFor="notice-start">
          <Input id="notice-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </FormField>
        <FormField label="끝나는 날" htmlFor="notice-end">
          <Input id="notice-end" type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
        </FormField>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {changed && (
        <Button onClick={confirm} loading={busy} disabled={!canEdit} block>
          {entry ? "공지 내용 바꾸기" : "공지 확정하기"}
        </Button>
      )}
      {entry && changed && <p className="text-sm text-muted">공지 내용을 바꾸면 고른 문구는 비워져요. 문구를 다시 만들어 주세요.</p>}
    </div>
  );
}
