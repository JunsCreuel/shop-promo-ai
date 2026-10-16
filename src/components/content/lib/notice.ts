import { NOTICE_KIND_OPTIONS } from "./labels";
import { noticeFormSchema, type NoticeForm } from "./postSchemas";

/** 공지 입력 칸 ↔ 확정된 공지 (순수 함수) */

/** 공지 입력 칸의 값 (날짜는 비어 있으면 "") */
export interface NoticeDraft {
  kind: (typeof NOTICE_KIND_OPTIONS)[number];
  text: string;
  startDate: string;
  endDate: string;
}

export const EMPTY_NOTICE: NoticeDraft = { kind: "휴무", text: "", startDate: "", endDate: "" };

/** 입력 칸 값 → 확정된 공지 (틀리면 오류 문장) */
export function toNotice(draft: NoticeDraft): { ok: true; notice: NoticeForm } | { ok: false; message: string } {
  const parsed = noticeFormSchema.safeParse({
    kind: draft.kind,
    text: draft.text,
    startDate: draft.startDate || null,
    endDate: draft.endDate || null,
  });
  if (parsed.success) return { ok: true, notice: parsed.data };
  const message = parsed.error.issues.find((i) => /[가-힣]/.test(i.message))?.message ?? "공지 내용을 다시 확인해 주세요.";
  return { ok: false, message };
}

/** 저장된 공지(종류가 자유 글)를 입력 칸 종류로: 모르는 종류는 "기타" */
export function toNoticeForm(notice: { kind: string; text: string; startDate: string | null; endDate: string | null } | null): NoticeForm | null {
  if (!notice) return null;
  const kind = (NOTICE_KIND_OPTIONS as readonly string[]).includes(notice.kind) ? (notice.kind as NoticeForm["kind"]) : "기타";
  return { kind, text: notice.text, startDate: notice.startDate, endDate: notice.endDate };
}
