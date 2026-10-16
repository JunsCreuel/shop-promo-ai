"use client";

import { useId } from "react";
import { FormField, Input, Select } from "@/components/ui";
import { NOTICE_KIND_OPTIONS } from "../lib/labels";
import type { NoticeDraft } from "../lib/notice";

export { EMPTY_NOTICE, toNotice, type NoticeDraft } from "../lib/notice";

/** 공지(휴무·영업시간 변경) 입력 칸 — 원장님이 확정한 내용만 AI 에 넘긴다 */
export function NoticeFields({ value, onChange, error }: { value: NoticeDraft; onChange: (next: NoticeDraft) => void; error?: string }) {
  const id = useId();
  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
      <FormField label="공지 종류" htmlFor={`${id}-kind`}>
        <Select
          id={`${id}-kind`}
          value={value.kind}
          onChange={(e) => onChange({ ...value, kind: e.target.value as NoticeDraft["kind"] })}
          options={NOTICE_KIND_OPTIONS.map((k) => ({ value: k, label: k }))}
        />
      </FormField>
      <FormField
        label="공지 내용"
        htmlFor={`${id}-text`}
        required
        help="손님께 알릴 내용을 그대로 적어 주세요. 날짜는 아래 칸에 넣으면 글 아래에 따로 붙어요."
        error={error}
        aside={`${value.text.length}/200`}
      >
        <Input
          id={`${id}-text`}
          value={value.text}
          maxLength={200}
          placeholder="예: 내부 정리로 하루 쉬어 갑니다"
          onChange={(e) => onChange({ ...value, text: e.target.value })}
        />
      </FormField>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="시작하는 날 (선택)" htmlFor={`${id}-start`}>
          <Input id={`${id}-start`} type="date" value={value.startDate} onChange={(e) => onChange({ ...value, startDate: e.target.value })} />
        </FormField>
        <FormField label="끝나는 날 (선택)" htmlFor={`${id}-end`}>
          <Input id={`${id}-end`} type="date" value={value.endDate} onChange={(e) => onChange({ ...value, endDate: e.target.value })} />
        </FormField>
      </div>
    </div>
  );
}
