import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils/cn";
import { TextButton, Title, clock, day } from "./fields";
import type { Ask, Project } from "./project";

type ReviewProps = {
  project: Project;
  /** 보고 있는 시안 (null = 지금 편집) */
  viewing: number | null;
  /** 지금 화면이 그 시안과 같은 모습인지 */
  same: (n: number) => boolean;
  time: number;
  onView: (n: number | null) => void;
  onOk: (n: number, ok: boolean) => void;
  onAdd: (version: number, at: number | null, text: string) => void;
  onAsk: (id: string, part: Partial<Ask> | null) => void;
  onGo: (a: Ask) => void;
};

/** 오른쪽: 저장한 시안마다 받은 수정 요청과 확정 */
export function ReviewPanel({ project, viewing, same, time, onView, onOk, onAdd, onAsk, onGo }: ReviewProps) {
  const { versions, asks } = project;
  const last = versions[versions.length - 1];
  const [picked, setPicked] = useState<number | null>(null);
  const [whole, setWhole] = useState(false);
  const [text, setText] = useState("");
  const now = versions.find((v) => v.n === (viewing ?? picked)) ?? last;
  if (!now) return <p className="p-5 text-sm text-muted">저장한 시안이 없어요.</p>;
  const mine = asks.filter((a) => a.version === now.n);
  const timed = same(now.n);
  const at = whole || !timed ? null : Math.round(time * 10) / 10;
  return (
    <div className="space-y-6 p-5">
      <section className="space-y-3">
        <Select aria-label="시안" value={String(now.n)} onChange={(e) => (viewing === null ? setPicked(Number(e.target.value)) : onView(Number(e.target.value)))} options={[...versions].reverse().map((v) => ({ value: String(v.n), label: `${v.n}차 시안${v.ok ? " · 확정" : ""}` }))} />
        <p className="text-sm text-muted">
          {day(now.at)} 저장{now.ok ? ` · ${day(now.ok)} 확정` : ""}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" block onClick={() => onView(viewing === null ? now.n : null)}>
            {viewing === null ? `${now.n}차 시안 보기` : "지금 편집으로"}
          </Button>
          <Button variant="secondary" size="sm" block onClick={() => onOk(now.n, !now.ok)}>
            {now.ok ? "확정 취소" : `${now.n}차 시안 확정`}
          </Button>
        </div>
      </section>
      <section className="space-y-3">
        <Title>{now.n}차 수정 요청</Title>
        {!mine.length && <p className="text-sm text-muted">받은 요청이 없어요.</p>}
        <ul className="space-y-2">
          {mine.map((a) => (
            <li key={a.id} className="space-y-2 rounded-card border border-line-soft p-3">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold tabular-nums">{a.at === null ? "영상 전체" : clock(a.at)}</span>
                {a.at !== null && <TextButton onClick={() => onGo(a)}>장면 열기</TextButton>}
                <button type="button" aria-label="요청 삭제" onClick={() => onAsk(a.id, null)} className="press ml-auto p-1 text-muted hover:text-ink">
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </div>
              <p className={cn("text-base break-words", a.done && "text-muted line-through")}>{a.text}</p>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={a.done} onChange={(e) => onAsk(a.id, { done: e.target.checked })} className="h-4 w-4 accent-ink" />
                반영함
              </label>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-3">
        <Title>요청 적기</Title>
        <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="요청 자리">
          {([false, true] as const).map((w) => (
            <button key={String(w)} type="button" role="radio" aria-checked={w === (at === null)} disabled={!w && !timed} onClick={() => setWhole(w)} className={cn("press rounded-btn border px-2 py-2 text-sm font-semibold tabular-nums disabled:text-line", w === (at === null) ? "border-brand-500 bg-brand-50" : "border-line text-muted")}>
              {w ? "영상 전체" : timed ? `지금 장면 ${clock(time)}` : "지금 장면"}
            </button>
          ))}
        </div>
        {!timed && <p className="text-sm text-muted">지금 편집이 {now.n}차와 달라요. 장면에 남기려면 {now.n}차 시안을 열어 주세요.</p>}
        <Textarea aria-label="수정 요청" rows={3} value={text} maxLength={400} onChange={(e) => setText(e.target.value)} />
        <Button
          variant="secondary"
          block
          disabled={!text.trim()}
          onClick={() => {
            onAdd(now.n, at, text.trim());
            setText("");
          }}
        >
          요청 추가
        </Button>
      </section>
    </div>
  );
}
