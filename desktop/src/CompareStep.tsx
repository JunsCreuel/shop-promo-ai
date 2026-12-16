import { useEffect, useRef, useState } from "react";
import { H, W } from "@/components/reels/drawReel";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { editRows, editSeconds, type EditPlan } from "@/lib/reels/edit";
import { absentFacts, factName, type CloseFact } from "@/lib/reels/facts";
import { WISHES, repeats, shapeOf, type Shape, type Wish } from "@/lib/reels/habit";
import { differences, recommend, type Planned } from "@/lib/reels/planEdits";
import { effectsOf, seen } from "@/lib/reels/reference";
import { cn } from "@/lib/utils/cn";
import { Chips, Heading, TextButton, toggled } from "./fields";
import { Mark } from "./icons";
import { More } from "./TopBar";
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
  /** 나중에 적은 정보를 그 안의 자막으로 */
  onAdd: (plan: string, keys: CloseFact[]) => void;
  onBack: () => void;
};

/** 2단계: 서로 다른 두 안을 나란히 보고 고른다 */
export function CompareStep({ project, planned, recent, busy, active, changed, memoed, onPick, onSmall, onMemo, onAgain, onAdd, onBack }: CompareProps) {
  const [words, setWords] = useState(true);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [note, setNote] = useState("");
  const nameOf = (id: string) => {
    const s = project.sources.find((x) => x.id === id);
    return s ? s.shows || s.name : "삭제한 자료";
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
  const gap = "gap-x-4 @min-[1200px]:gap-x-6";
  return (
    <div className="h-full space-y-8 overflow-y-auto p-4 @min-[1200px]:p-6">
      {missing.length > 0 && (
        <Notice tone="danger">
          <span className="flex flex-wrap items-center gap-x-4">
            {missing.map((m) => (
              <span key={m.key}>
                {m.label} 없음 · 사장님께 “{m.ask}”
              </span>
            ))}
          </span>
        </Notice>
      )}
      <section className="space-y-3">
        <Heading
          aside={
            <label className="flex h-10 items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={!words} onChange={(e) => setWords(!e.target.checked)} className="h-4 w-4 accent-ink" />
              글자 빼고 보기
            </label>
          }
        >
          편집안 비교
        </Heading>
      </section>
      <div ref={top} className={cn("grid scroll-mt-4 grid-cols-2", gap)}>
        {project.plans.map((p) => (
          <PlanCard key={p.id} project={project} plan={p} best={p.id === best} mine={project.edit?.id === p.id} words={words} busy={busy || !active} changed={changed?.[p.id] ?? null} onBack={onBack} again={repeats(shapeOf(project.name, p, roleOf), recent)} nameOf={nameOf} onPick={() => onPick(p)} onSmall={() => onSmall(p)} onAdd={(keys) => onAdd(p.id, keys)} />
        ))}
      </div>
      {a && b && apart.length > 0 && (
        <table className="w-full table-fixed text-left text-sm">
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="w-28 py-2 font-normal text-muted">
                차이
              </th>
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
      <div className={cn("grid grid-cols-2 items-start border-t border-line-soft pt-6", gap)}>
        <section className="space-y-4">
          <Heading>편집 조건</Heading>
          <Chips label="편집 조건" options={WISHES} on={wishes} onToggle={(k) => setWishes((all) => toggled(all, k))} />
          <Button
            variant="secondary"
            disabled={!wishes.length}
            onClick={() => {
              onAgain(wishes);
              setWishes([]);
            }}
          >
            선택한 조건으로 다시 편집
          </Button>
        </section>
        <section className="space-y-4">
          <Heading>{[project.brief.shop.trim(), "메모"].filter(Boolean).join(" ")}</Heading>
          <Input aria-label="메모" placeholder="고른 이유 · 사장님 의견" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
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
        <section className="space-y-3 border-t border-line-soft pt-6">
          <Heading>참고 영상</Heading>
          <ul className="space-y-3 text-sm">
            {rhythm.used.map((r) => (
              <li key={r.id} className="space-y-1">
                <p className="font-semibold">{r.title}</p>
                {effectsOf(r, rhythm, project.plans).map((e) => (
                  <p key={e.label} className="flex gap-2">
                    <span className={cn("w-20 shrink-0 font-semibold", e.done ? "text-ink" : "text-brand-700")}>{e.done ? "편집에 반영" : "직접 확인"}</span>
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
                  <span className="w-20 shrink-0 font-semibold text-muted">{seen(s.ref) ? "반영 안 함" : "링크 보관"}</span>
                  <span className="text-body">{s.why}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {advice.length > 0 && (
        <section className="space-y-1 border-t border-line-soft pt-6">
          <Heading>추가 촬영 추천</Heading>
          <p className="text-base text-body">{advice[0]}</p>
        </section>
      )}
    </div>
  );
}

type CardProps = { project: Project; plan: EditPlan; best: boolean; mine: boolean; words: boolean; busy: boolean; changed: string[] | null; again: string[]; nameOf: (id: string) => string; onBack: () => void; onPick: () => void; onSmall: () => void; onAdd: (keys: CloseFact[]) => void };

function PlanCard({ project, plan, best, mine, words, busy, changed, again, nameOf, onBack, onPick, onSmall, onAdd }: CardProps) {
  const { opened } = useOpened(project);
  const { canvas, t, length, playing, seek, toggle } = usePlayer({ project, edit: plan, media: opened, off: busy, words });
  const rows = editRows(plan, nameOf, (id) => project.sources.find((s) => s.id === id)?.length ?? 0);
  const absent = absentFacts(plan, project.brief);
  const extra = [...plan.unused.map((u) => `뺀 자료: ${nameOf(u.source)} (${u.why})`), ...plan.notes, ...again];
  return (
    <article className="flex min-w-0 flex-col gap-4">
      <header className={cn("border-t-2 pt-4", best ? "border-brand-500" : "border-line")}>
        <div className="flex items-center gap-3">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <h3 className="font-display text-xl font-bold">{plan.name}</h3>
            {best && <span className="text-sm font-semibold text-brand-700">추천</span>}
            {mine && <span className="text-sm font-semibold text-body">다듬는 중</span>}
            <span className="text-sm text-muted tabular-nums">{editSeconds(plan)}초</span>
          </div>
          <div className="ml-auto flex shrink-0 gap-1">
            {mine ? (
              <Button disabled={busy} onClick={onBack}>
                이어서 다듬기
              </Button>
            ) : (
              <Button variant={best && !project.edit ? "primary" : "secondary"} disabled={busy} onClick={onPick}>
                이 안으로 다듬기
              </Button>
            )}
            <More items={[{ label: "검토용 MP4 저장", onClick: onSmall, disabled: busy }, ...(mine ? [{ label: "이 안으로 처음부터 다듬기", onClick: onPick, disabled: busy }] : [])]} />
          </div>
        </div>
        <p className="mt-1 text-sm break-keep text-body">
          {plan.who} · {plan.why}
        </p>
      </header>
      {changed && (
        <div role="status" className="rounded-btn bg-subtle px-4 py-3 text-sm">
          <p className="font-semibold">{changed.length ? "바뀐 장면" : "바뀐 장면 없음"}</p>
          {changed.map((c) => (
            <p key={c} className="tabular-nums">
              {c}
            </p>
          ))}
        </div>
      )}
      {absent.length > 0 && (
        <div className="flex items-center gap-2 rounded-btn bg-subtle py-1 pl-4 text-sm">
          <span className="flex-1 break-keep">영상에 없는 정보: {absent.map((k) => factName(k, project.brief)).join(", ")}</span>
          <TextButton onClick={() => onAdd(absent)}>빠진 자막 추가</TextButton>
        </div>
      )}
      <div className="bg-subtle p-4">
        <canvas ref={canvas} width={W / 2} height={H / 2} aria-label={`${plan.name} 미리 보기`} className="mx-auto block aspect-[9/16] h-[clamp(320px,48vh,480px)] rounded-print" />
      </div>
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" aria-label={`${plan.name} ${playing ? "멈춤" : "재생"}`} onClick={toggle}>
          <Mark name={playing ? "pause" : "play"} />
        </Button>
        <input type="range" aria-label="재생 위치" min={0} max={length} step={0.05} value={t} onChange={(e) => seek(Number(e.target.value))} className="min-w-0 flex-1 accent-brand-500" />
      </div>
      <details className="border-t border-line-soft pt-3">
        <summary className="cursor-pointer rounded-btn py-1 text-sm font-semibold">장면 {rows.length}개</summary>
        <ol className="mt-2 divide-y divide-line-soft text-sm">
          {rows.map((r, i) => (
            <li key={plan.cuts[i].id} className="grid grid-cols-[88px_1fr] gap-x-3 py-2.5">
              <span className="text-muted tabular-nums">{r.time}</span>
              <div className="min-w-0 space-y-0.5 break-keep">
                <p className="font-semibold">{r.text}</p>
                <p className="truncate text-muted">
                  {r.source} · {r.span}
                </p>
                <p className="text-body">{r.reason}</p>
              </div>
            </li>
          ))}
        </ol>
        {extra.map((n) => (
          <p key={n} className="pt-1 text-sm break-keep text-muted">
            {n}
          </p>
        ))}
      </details>
    </article>
  );
}
