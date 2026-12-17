import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils/cn";
import { useCover } from "./controls";
import { statusOf, whenOf, type Draft, type Log, type Talk } from "./roomDrafts";
import { Act, Line, Quiet, SELECT } from "./RoomParts";

const KINDS = { print: { name: "발주", hint: "인쇄소 · 규격 · 수량" }, post: { name: "게시", hint: "게시한 곳 · 주소" } } as const;
type LogProps = { project: string; draft: Draft; all: readonly Draft[]; /** 확인하지 않은 요청 수 */ open: number; onChange: (part: Partial<Draft>) => void; onClose: () => void };

/** 시안 한 버전의 승인 · 발주 · 게시 기록. 발주와 게시는 승인한 버전에만 적는다 */
export function VersionLog({ project, draft, all, open, onChange, onClose }: LogProps) {
  useCover(true);
  const [who, setWho] = useState("");
  const [kind, setKind] = useState<Log["kind"]>("print");
  const [to, setTo] = useState("");
  const [told, setTold] = useState("");
  const logs = draft.logs ?? [];
  const live = logs.some((l) => !l.off);
  const newer = all.findLast((d) => d.n > draft.n);
  const now = () => new Date().toISOString();
  const rows = [
    ["받은 때", whenOf(draft.at)],
    ["작업", draft.src ? "스튜디오 제작" : draft.by || "외부 작업"],
    ["사장님께 전달", draft.asked ? whenOf(draft.asked) : "기록 없음"],
  ] as const;
  const take = (f: { file: string; name: string }) =>
    window.studio.saveBack(project, f.file, f.name).then(
      (at) => at && setTold("작업 파일 저장됨"),
      () => setTold("파일을 저장하지 못했어요. 다시 눌러 주세요."),
    );
  return (
    <Modal open onClose={onClose} title={`V${draft.n} 버전 기록`}>
      <div className="space-y-5 text-[14px]">
        <dl>
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-3 border-b border-line-soft py-2.5">
              <dt className="w-28 shrink-0 text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          {(draft.files ?? []).map((f) => (
            <div key={f.file} className="flex items-center gap-3 border-b border-line-soft py-1">
              <dt className="w-28 shrink-0 text-muted">작업 파일</dt>
              <dd className="min-w-0 flex-1 truncate">{f.name}</dd>
              <Quiet aria-label={`${f.name} 저장`} onClick={() => void take(f)}>
                <Icon name="download" className="h-4 w-4" />
                저장
              </Quiet>
            </div>
          ))}
        </dl>
        <section>
          <h3 className="mb-2 font-bold">{statusOf(draft)}</h3>
          {draft.ok ? (
            <div className="flex items-center justify-between gap-3">
              <p>{[draft.okBy, whenOf(draft.ok)].filter(Boolean).join(" · ")}</p>
              <Line disabled={live} title={live ? "발주 · 게시 기록 취소 필요" : undefined} onClick={() => onChange({ ok: undefined, okBy: undefined })}>
                승인 취소
              </Line>
            </div>
          ) : (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (who.trim()) onChange({ ok: now(), okBy: who.trim() });
              }}
            >
              <Input aria-label="승인한 사람" placeholder="승인한 사람" value={who} maxLength={30} onChange={(e) => setWho(e.target.value)} />
              <Act type="submit" className="h-11" disabled={!who.trim()}>
                승인 기록
              </Act>
            </form>
          )}
          {open > 0 && <p className="mt-2 text-[13px] text-[#a8441f]">{`미확인 요청 ${open}건`}</p>}
        </section>
        <section>
          <h3 className="mb-2 font-bold">발주 · 게시</h3>
          {newer && <p role="alert" className="mb-2 text-[13px] font-semibold text-[#a8441f]">{`최신 시안 V${newer.n} · ${statusOf(newer)}`}</p>}
          {logs.map((l) => (
            <div key={l.id} className="flex items-center gap-3 border-b border-line-soft py-1.5">
              <b className="shrink-0">{KINDS[l.kind].name}</b>
              <span className={cn("min-w-0 flex-1 truncate", l.off && "text-muted line-through")} title={l.to}>{`${whenOf(l.at)} · ${l.to}`}</span>
              {l.off ? <span className="shrink-0 text-[13px] text-muted">{`취소 ${whenOf(l.off)}`}</span> : <Quiet onClick={() => onChange({ logs: logs.map((x) => (x.id === l.id ? { ...x, off: now() } : x)) })}>취소로 표시</Quiet>}
            </div>
          ))}
          {draft.ok ? (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!to.trim()) return;
                onChange({ logs: [...logs, { id: crypto.randomUUID(), kind, at: now(), to: to.trim() }] });
                setTo("");
              }}
            >
              <select aria-label="기록 종류" value={kind} onChange={(e) => setKind(e.target.value === "post" ? "post" : "print")} className={cn(SELECT, "w-24 shrink-0")}>
                <option value="print">발주</option>
                <option value="post">게시</option>
              </select>
              <Input aria-label="기록 내용" placeholder={KINDS[kind].hint} value={to} maxLength={120} onChange={(e) => setTo(e.target.value)} />
              <Line type="submit" className="h-11" disabled={!to.trim()}>
                기록 추가
              </Line>
            </form>
          ) : (
            !logs.length && <p className="text-muted">승인 후 기록</p>
          )}
        </section>
        <p role="status" className="text-[13px] text-muted">
          {told}
        </p>
      </div>
    </Modal>
  );
}

/** 사장님께 받은 메시지 원문. 정리한 수정 요청과 견줄 때 펼친다 */
export function Talks({ talks, onAdd, onClose }: { talks: readonly Talk[]; onAdd: (text: string) => void; onClose: () => void }) {
  useCover(true);
  const [text, setText] = useState("");
  const add = () => {
    onAdd(text.trim());
    setText("");
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="받은 메시지"
      footer={
        <Act className="h-10" disabled={!text.trim()} onClick={add}>
          메시지 등록
        </Act>
      }
    >
      <div className="space-y-4">
        <Textarea aria-label="메시지 원문" placeholder="메시지 원문" rows={4} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} />
        <ul>
          {[...talks].reverse().map((t) => (
            <li key={t.id} className="border-t border-line-soft">
              <details>
                <summary className="cursor-pointer py-2.5 text-[14px]">
                  <span className="mr-2 text-muted">{whenOf(t.at)}</span>
                  {t.text.split("\n")[0].slice(0, 28)}
                </summary>
                <p className="mb-3 rounded-[7px] bg-[#f0f3ed] p-3 text-[14px] leading-relaxed whitespace-pre-line select-text">{t.text}</p>
              </details>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
