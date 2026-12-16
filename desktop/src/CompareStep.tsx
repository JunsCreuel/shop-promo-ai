import { useEffect, useRef, useState } from "react";
import { H, W } from "@/components/reels/drawReel";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { editRows, editSeconds, type EditPlan } from "@/lib/reels/edit";
import { WISHES, repeats, shapeOf, type Shape, type Wish } from "@/lib/reels/habit";
import { differences, recommend, type Planned } from "@/lib/reels/planEdits";
import { effectsOf, seen } from "@/lib/reels/reference";
import { cn } from "@/lib/utils/cn";
import { Chips, Title, toggled } from "./fields";
import type { Project } from "./project";
import { useOpened } from "./useProject";
import { usePlayer } from "./usePlayer";

type CompareProps = {
  project: Project;
  planned: Planned;
  recent: readonly Shape[];
  busy: boolean;
  active: boolean;
  /** 다시 편집한 뒤 안마다 달라진 것 */
  changed: Readonly<Record<string, string[]>> | null;
  memoed: boolean;
  onPick: (plan: EditPlan) => void;
  onSmall: (plan: EditPlan) => void;
  onMemo: (note: string) => void;
  onAgain: (wishes: Wish[]) => void;
  onBack: () => void;
};

/** 2단계: 서로 다른 두 안을 나란히 보고 고른다 */
export function CompareStep({ project, planned, recent, busy, active, changed, memoed, onPick, onSmall, onMemo, onAgain, onBack }: CompareProps) {
  const [words, setWords] = useState(true);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [note, setNote] = useState("");
  const nameOf = (id: string) => {
    const s = project.sources.find((x) => x.id === id);
    return s ? s.shows || s.name : "빠진 원본";
  };
  const roleOf = (id: string) => project.sources.find((s) => s.id === id)?.role;
  const best = recommend(planned);
  const [a, b] = project.plans;
  const { missing, rhythm, advice } = planned;
  const apart = a && b ? differences(a, b, nameOf) : [];
  const top = useRef<HTMLDivElement>(null);
  // 다시 편집하면 안마다 달라진 것이 보이는 자리로
  useEffect(() => {
    if (changed) top.current?.scrollIntoView({ block: "start" });
  }, [changed]);
  return (
    <div className="h-full space-y-6 overflow-y-auto p-6">
      {missing.length > 0 && <Notice tone="danger">빠진 정보: {missing.map((m) => `${m.label} — 사장님께 "${m.ask}"`).join(" / ")}</Notice>}
      <div className="flex items-center gap-3">
        <Title>두 안의 차이</Title>
        <label className="ml-auto flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={!words} onChange={(e) => setWords(!e.target.checked)} className="h-4 w-4 accent-ink" />
          글자 빼고 보기
        </label>
      </div>
      {apart.length > 0 && (
        <ul className="space-y-1 text-sm text-body">
          {apart.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      <div ref={top} className="grid scroll-mt-4 grid-cols-2 gap-6">
        {project.plans.map((p) => (
          <PlanCard key={p.id} project={project} plan={p} best={p.id === best} mine={project.edit?.id === p.id} words={words} busy={busy || !active} changed={changed?.[p.id] ?? null} onBack={onBack} again={repeats(shapeOf(project.name, p, roleOf), recent)} nameOf={nameOf} onPick={() => onPick(p)} onSmall={() => onSmall(p)} />
        ))}
      </div>
      <div className="grid grid-cols-2 items-start gap-6">
        <section className="space-y-3 rounded-card border border-line-soft p-5">
          <Title>편집 조건</Title>
          <Chips label="편집 조건" options={WISHES} on={wishes} onToggle={(k) => setWishes((all) => toggled(all, k))} />
          <Button
            variant="secondary"
            size="sm"
            disabled={!wishes.length}
            onClick={() => {
              onAgain(wishes);
              setWishes([]);
            }}
          >
            선택한 조건으로 다시 편집
          </Button>
        </section>
        <section className="space-y-3 rounded-card border border-line-soft p-5">
          <Title>{project.brief.shop.trim()} 메모</Title>
          <Input aria-label="메모" placeholder="고른 까닭 · 사장님 말씀" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              disabled={!note.trim()}
              onClick={() => {
                onMemo(note);
                setNote("");
              }}
            >
              메모 저장
            </Button>
            {memoed && !note && (
              <span role="status" className="text-sm text-muted">
                메모 저장됨
              </span>
            )}
          </div>
        </section>
      </div>
      {(rhythm.used.length > 0 || rhythm.skipped.length > 0) && (
        <section className="space-y-3">
          <Title>참고 영상</Title>
          <ul className="space-y-3 text-sm">
            {rhythm.used.map((r) => (
              <li key={r.id} className="space-y-1">
                <p className="font-semibold">{r.title}</p>
                {effectsOf(r, rhythm, project.plans).map((e) => (
                  <p key={e.label} className="flex gap-2">
                    <span className={cn("w-20 shrink-0 font-semibold", e.done ? "text-ink" : "text-brand-700")}>{e.done ? "편집에 반영" : "담당자 확인"}</span>
                    <span className="text-body">
                      {e.label} · {e.how}
                    </span>
                  </p>
                ))}
              </li>
            ))}
            {rhythm.skipped.map((s) => (
              <li key={s.ref.id}>
                <p className="font-semibold">{s.ref.title}</p>
                <p className="flex gap-2">
                  <span className="w-20 shrink-0 font-semibold text-muted">{seen(s.ref) ? "쓰지 않음" : "링크 보관"}</span>
                  <span className="text-body">{s.why}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {advice.length > 0 && (
        <section className="space-y-1">
          <Title>한 번만 더 찍는다면</Title>
          <p className="text-sm text-body">{advice[0]}</p>
        </section>
      )}
    </div>
  );
}

type CardProps = { project: Project; plan: EditPlan; best: boolean; mine: boolean; words: boolean; busy: boolean; changed: string[] | null; again: string[]; nameOf: (id: string) => string; onBack: () => void; onPick: () => void; onSmall: () => void };

function PlanCard({ project, plan, best, mine, words, busy, changed, again, nameOf, onBack, onPick, onSmall }: CardProps) {
  const { opened } = useOpened(project);
  const { canvas, t, length, playing, seek, toggle } = usePlayer({ project, edit: plan, media: opened, off: busy, words });
  const rows = editRows(plan, nameOf, (id) => project.sources.find((s) => s.id === id)?.length ?? 0);
  return (
    <article className={cn("space-y-4 rounded-card border p-5", best ? "border-brand-500" : "border-line-soft")}>
      <header>
        <div className="flex items-baseline gap-2">
          <h3 className="font-display text-lg font-bold">{plan.name}</h3>
          {best && <span className="text-sm font-semibold text-brand-700">추천</span>}
          <span className="ml-auto text-sm text-muted tabular-nums">{editSeconds(plan)}초</span>
        </div>
        <p className="text-sm text-body">
          {plan.who} · {plan.why}
        </p>
        {plan.question && <p className="mt-1 text-sm font-semibold">“{plan.question}”</p>}
      </header>
      {changed && (
        <div role="status" className="rounded-btn bg-subtle px-4 py-3 text-sm">
          <p className="font-semibold">{changed.length ? "달라진 것" : "이 조건으로는 달라진 것이 없어요"}</p>
          {changed.map((c) => (
            <p key={c} className="tabular-nums">
              {c}
            </p>
          ))}
        </div>
      )}
      <div className="rounded-panel bg-subtle p-4">
        <canvas ref={canvas} width={W / 2} height={H / 2} aria-label={`${plan.name} 미리 보기`} className="mx-auto block aspect-[9/16] h-[400px] rounded-print shadow-object" />
      </div>
      <div className="flex items-center gap-3">
        <Button variant="secondary" size="sm" onClick={toggle}>
          {playing ? "멈춤" : "재생"}
        </Button>
        <input type="range" aria-label="재생 위치" min={0} max={length} step={0.05} value={t} onChange={(e) => seek(Number(e.target.value))} className="min-w-0 flex-1 accent-ink" />
      </div>
      <ol className="divide-y divide-line-soft border-y border-line-soft text-sm">
        {rows.map((r, i) => (
          <li key={plan.cuts[i].id} className="grid grid-cols-[88px_1fr] gap-x-3 py-2.5">
            <span className="text-muted tabular-nums">{r.time}</span>
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold">{r.text}</p>
              <p className="truncate text-muted">
                {r.source} · {r.span}
              </p>
              <p className="text-body">{r.reason}</p>
              {r.next !== "끝" && <p className="text-muted">→ {r.next}</p>}
            </div>
          </li>
        ))}
      </ol>
      {[...plan.unused.map((u) => `안 쓴 원본: ${nameOf(u.source)} — ${u.why}`), ...plan.notes, ...again].map((n) => (
        <p key={n} className="text-sm text-muted">
          {n}
        </p>
      ))}
      <div className="flex gap-2">
        {mine ? (
          <>
            <Button block disabled={busy} onClick={onBack}>
              이어서 다듬기
            </Button>
            <Button variant="secondary" className="shrink-0" disabled={busy} onClick={onPick}>
              처음부터
            </Button>
          </>
        ) : (
          <Button block variant={best && !project.edit ? "primary" : "secondary"} disabled={busy} onClick={onPick}>
            이 안으로 다듬기
          </Button>
        )}
        <Button variant="secondary" className="shrink-0" disabled={busy} onClick={onSmall}>
          작은 영상 저장
        </Button>
      </div>
    </article>
  );
}
