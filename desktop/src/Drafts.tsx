import { useState } from "react";
import { H, W } from "@/components/reels/drawReel";
import { Input } from "@/components/ui/Input";
import { editRows, editSeconds, type EditPlan } from "@/lib/reels/edit";
import { WISHES, type Wish } from "@/lib/reels/habit";
import { differences, recommend, type Planned } from "@/lib/reels/planEdits";
import { effectsOf, seen } from "@/lib/reels/reference";
import { cn } from "@/lib/utils/cn";
import { Go, IconButton, Plain } from "./controls";
import { Chips, toggled } from "./fields";
import { Mark } from "./icons";
import type { Project } from "./project";
import { useOpened } from "./useProject";
import { usePlayer } from "./usePlayer";

type DraftsProps = {
  project: Project;
  planned: Planned;
  drafts: readonly EditPlan[];
  /** 지금 편집이 시작한 초안 */
  mine: string;
  off: boolean;
  again: (e: EditPlan) => string[];
  changed: Readonly<Record<string, string[]>> | null;
  memoed: boolean;
  onPick: (plan: EditPlan) => void;
  onFocus: (text: string) => void;
  onAgain: (wishes: Wish[]) => void;
  onMemo: (note: string) => void;
  onRefs: () => void;
  onClose: () => void;
};

/** 같은 자료로 만든 초안을 나란히 재생해 보고 고른다 */
export function Drafts({ project, planned, drafts, mine, off, again, changed, memoed, onPick, onFocus, onAgain, onMemo, onRefs, onClose }: DraftsProps) {
  const [words, setWords] = useState(true);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [note, setNote] = useState("");
  const nameOf = (id: string) => {
    const s = project.sources.find((x) => x.id === id);
    return s ? s.shows || s.name : "삭제한 자료";
  };
  const { rhythm, advice } = planned;
  const best = recommend(planned);
  const [a, b] = planned.plans;
  const apart = a && b ? differences(a, b, nameOf) : [];
  return (
    <section aria-label="초안 비교" className="absolute inset-0 z-30 overflow-y-auto bg-line-soft">
      <div className="sticky top-0 z-10 flex items-center gap-2 bg-line-soft px-4 py-2">
        <Plain onClick={onClose}>
          <Mark name="undo" className="h-4 w-4" />
          편집으로 돌아가기
        </Plain>
        <label className="ml-auto flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={!words} onChange={(e) => setWords(!e.target.checked)} className="h-4 w-4 accent-ink" />
          자막 빼고 보기
        </label>
      </div>
      <div className="flex justify-center gap-8 px-6 pb-8">
        {drafts.map((p) => (
          <Draft key={p.id} project={project} plan={p} words={words} off={off} mine={p.id === mine} best={p.id === best} nameOf={nameOf} notes={[...(changed?.[p.id] ?? []), ...again(p)]} onPick={() => onPick(p)} />
        ))}
      </div>
      <div className="mx-auto max-w-5xl space-y-8 bg-surface p-8">
        {apart.length > 0 && a && b && (
          <table className="w-full table-fixed text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                <td className="w-28" />
                {[a, b].map((p) => (
                  <th key={p.id} scope="col" className="py-2 pr-4 font-bold">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {apart.map((d) => (
                <tr key={d.label} className="align-top">
                  <th scope="row" className="py-2 font-normal text-muted">
                    {d.label}
                  </th>
                  <td className="py-2 pr-4 break-keep">{d.x}</td>
                  <td className="py-2 pr-4 break-keep">{d.y}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {planned.plans.length > 0 && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              onAgain(wishes);
              setWishes([]);
            }}
          >
            <Chips label="초안 조건" options={WISHES} on={wishes} onToggle={(k) => setWishes((all) => toggled(all, k))} />
            <div className="flex gap-2">
              <Input aria-label="강조할 부분" placeholder="강조할 부분 · 케이크 안쪽 딸기" value={project.focus} maxLength={60} onChange={(e) => onFocus(e.target.value)} />
              <Plain type="submit" className="h-12! border border-line">
                초안만 다시 만들기
              </Plain>
            </div>
          </form>
        )}
        <div className="flex gap-2">
          <Input aria-label="가게 메모" placeholder="가게 메모 · 고른 이유 · 사장님 의견" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
          <Plain
            className="h-12! border border-line"
            disabled={!note.trim()}
            onClick={() => {
              onMemo(note);
              setNote("");
            }}
          >
            {memoed && !note ? "메모 저장됨" : "메모 저장"}
          </Plain>
        </div>
        <div className="space-y-2 text-sm">
          {rhythm.used.map((r) => (
            <div key={r.id}>
              <p className="font-semibold">참고 영상: {r.title}</p>
              {effectsOf(r, rhythm, planned.plans).map((e) => (
                <p key={e.label} className="text-body">
                  <span className={cn("mr-2 font-semibold", e.done ? "text-ink" : "text-brand-700")}>{e.done ? "초안에 반영" : "직접 확인"}</span>
                  {e.label} · {e.how}
                </p>
              ))}
            </div>
          ))}
          {rhythm.skipped.map((s) => (
            <p key={s.ref.id}>
              <span className="font-semibold">참고 영상: {s.ref.title}</span> <span className="text-muted">{seen(s.ref) ? "반영 안 함" : "링크만 저장됨"} · {s.why}</span>
            </p>
          ))}
          {planned.one && planned.plans.length > 0 && <p className="text-body">서로 다른 장면 부족 · 초안 1개</p>}
          {advice[0] && planned.plans.length > 0 && <p className="text-body">더 찍으면 좋은 장면: {advice[0]}</p>}
          <Plain className="-ml-3" onClick={onRefs}>
            참고 영상 열기
          </Plain>
        </div>
      </div>
    </section>
  );
}

function Draft({ project, plan, words, off, mine, best, nameOf, notes, onPick }: { project: Project; plan: EditPlan; words: boolean; off: boolean; mine: boolean; best: boolean; nameOf: (id: string) => string; notes: string[]; onPick: () => void }) {
  const { opened } = useOpened(project);
  const { canvas, t, length, playing, seek, toggle } = usePlayer({ project, edit: plan, media: opened, off, words });
  const rows = editRows(plan, nameOf, (id) => project.sources.find((s) => s.id === id)?.length ?? 0);
  return (
    <article className="flex w-[min(30vw,320px)] min-w-0 flex-col items-center gap-2">
      <button type="button" aria-label={`${plan.name} ${playing ? "멈춤" : "재생"}`} onClick={toggle} className="relative block w-full max-w-[calc(52vh*9/16)]">
        <canvas ref={canvas} width={W / 2} height={H / 2} className="block w-full rounded-print shadow-object" />
        {!playing && <Mark name="play" className="absolute inset-0 m-auto h-14 w-14 rounded-full bg-ink/70 p-3.5 text-white" />}
      </button>
      <div className="flex w-full max-w-[calc(52vh*9/16)] items-center">
        <IconButton label={`${plan.name} 처음으로`} onClick={() => seek(0)}>
          <Mark name="undo" className="h-4 w-4" />
        </IconButton>
        <input type="range" aria-label={`${plan.name} 재생 위치`} min={0} max={length} step={0.05} value={t} onChange={(e) => seek(Number(e.target.value))} className="min-w-0 flex-1" />
      </div>
      <p className="text-center text-base font-bold">
        {plan.name} <span className="font-normal text-muted tabular-nums">{editSeconds(plan)}초</span>
      </p>
      {mine ? (
        <Plain className="border border-ink" onClick={onPick}>
          이 초안으로 처음부터
        </Plain>
      ) : best ? (
        <Go onClick={onPick}>이 초안으로 편집</Go>
      ) : (
        <Plain className="h-11! border border-ink text-base!" onClick={onPick}>
          이 초안으로 편집
        </Plain>
      )}
      <details className="w-full text-sm">
        <summary className="cursor-pointer text-center text-muted">장면 {rows.length}개</summary>
        <ol className="mt-2 space-y-2">
          {rows.map((r, i) => (
            <li key={plan.cuts[i].id} className="break-keep">
              <span className="text-muted tabular-nums">{r.time}</span> <span className="font-semibold">{r.text}</span>
              <span className="block text-body">{r.reason}</span>
            </li>
          ))}
          {[...plan.unused.map((u) => `뺀 자료: ${nameOf(u.source)} (${u.why})`), ...plan.notes, ...notes].map((n) => (
            <li key={n} className="text-muted">
              {n}
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}
