import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils/cn";
import { WHO, type Draft, type Note, type Who } from "./roomDrafts";
import { Mark } from "./icons";
import { Num, Quiet } from "./RoomParts";

type NotesProps = {
  notes: readonly Note[];
  drafts: readonly Draft[];
  active: string;
  /** 목록 위: 이 버전의 상태와 받은 메시지 */
  head: ReactNode;
  onActive: (n: Note) => void;
  onDone: (id: string, done: boolean) => void;
  onGone: (id: string) => void;
};
/** 수정 요청 목록 */
export function RoomNotes({ notes, drafts, active, head, onActive, onDone, onGone }: NotesProps) {
  const [left, setLeft] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (active) list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const open = notes.filter((n) => !n.done);
  const shown = left ? open : notes;
  const sort = (on: boolean, label: string, n: number) => (
    <button type="button" aria-pressed={left === on} onClick={() => setLeft(on)} className={cn("press rounded-[7px] text-[13px] tabular-nums", left === on ? "font-bold text-brand-500" : "text-muted")}>
      {label} {n}
    </button>
  );
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {head}
      <div className="flex items-center gap-4 border-b border-line-soft px-5 py-[15px]">
        {sort(false, "전체", notes.length)}
        {sort(true, "미완료", open.length)}
      </div>
      {!shown.length && <p className="px-5 py-8 text-center text-muted">{left && notes.length ? "미완료 요청 없음" : "수정 요청 없음"}</p>}
      <ul ref={list} aria-label="수정 요청">
        {shown.map((n) => (
          <li key={n.id} className={cn("border-b border-line-soft px-5 py-[17px]", n.id === active && "bg-subtle shadow-[inset_3px_0_var(--color-mark)]")}>
            <button type="button" aria-pressed={n.id === active} onClick={() => onActive(n)} className="block w-full text-left">
              <span className="flex items-center gap-[9px]">
                <Num n={n.n} on={n.id === active} />
                <b className="min-w-0 flex-1 truncate text-[14px] font-semibold">{WHO[n.by]}</b>
                {n.x === null && <span className="text-xs text-muted">위치 없음</span>}
                <span className="shrink-0 text-xs text-muted">V{drafts.find((d) => d.id === n.draft)?.n}</span>
              </span>
              <span className="mt-[9px] mb-[7px] ml-[33px] block leading-[1.65] whitespace-pre-line">{n.text}</span>
            </button>
            <div className="ml-[25px] flex items-center">
              <Quiet className="h-7 text-xs text-[#526a57]" onClick={() => onDone(n.id, !n.done)}>
                <Icon name="check" className="h-[15px] w-[15px]" />
                {n.done ? "확인 완료 · 다시 열기" : "확인 완료로 표시"}
              </Quiet>
              {n.id === active && (
                <Quiet className="h-7 text-xs text-muted" onClick={() => onGone(n.id)}>
                  지우기
                </Quiet>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

type WriteProps = { input: RefObject<HTMLTextAreaElement | null>; off: boolean; placing: boolean; placed: boolean; onPlacing: () => void; onSave: (text: string, by: Who) => void };
/** 새 수정 요청. 자리는 정해도 되고 안 정해도 된다 */
export function RoomWrite({ input, off, placing, placed, onPlacing, onSave }: WriteProps) {
  const [text, setText] = useState("");
  const [by, setBy] = useState<Who>("사장님");
  const save = () => {
    if (!text.trim() || off) return;
    onSave(text, by);
    setText("");
  };
  return (
    <>
      {(placing || placed) && <p role="status" className="mb-2.5 rounded-[6px] bg-[#f0f3ed] px-3 py-2.5 text-xs text-[#47624e]">{placed ? "수정 위치 지정됨" : "포스터에서 수정할 위치 선택"}</p>}
      <div role="group" aria-label="요청한 사람" className="mb-2 flex gap-1">
        {(["사장님", "담당자"] as const).map((w) => (
          <Quiet key={w} aria-pressed={by === w} disabled={off} className={cn("h-7 text-xs", by === w ? "bg-brand-50 font-bold text-brand-500" : "text-muted")} onClick={() => setBy(w)}>
            {WHO[w]}
          </Quiet>
        ))}
      </div>
      <div className="rounded-[11px] border border-[#d4dbd1] px-3 pt-3 pb-[9px] shadow-[0_1px_5px_#2235210c] focus-within:border-[#557060]">
        <textarea
          ref={input}
          aria-label="수정할 내용"
          placeholder={off ? "시안 선택 필요" : "수정할 내용 입력"}
          value={text}
          disabled={off}
          maxLength={300}
          rows={2}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            save();
          }}
          className="block min-h-14 w-full resize-none bg-transparent px-0.5 pb-[5px] text-[14px] placeholder:text-[#818980]"
          style={{ outline: "none" }}
        />
        <div className="flex items-center justify-between">
          <Quiet className={cn("text-xs", placing && "bg-brand-50")} aria-pressed={placing} disabled={off} onClick={onPlacing}>
            <Icon name="message" className="h-[15px] w-[15px]" />
            위치 지정
          </Quiet>
          <button type="button" aria-label="수정 요청 남기기" title="수정 요청 남기기" disabled={off || !text.trim()} onClick={save} className="press grid h-8 w-8 place-items-center rounded-[7px] bg-[#263c34] text-white hover:bg-[#345044] disabled:opacity-45">
            <Mark name="up" className="h-[17px] w-[17px]" />
          </button>
        </div>
      </div>
    </>
  );
}
