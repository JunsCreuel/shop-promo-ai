import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { medicalAdNote, medicalAdWords, MEDICAL_REVIEW_NOTE } from "@/components/auto-banner/medicalAd";
import { H, W } from "@/components/reels/drawReel";
import { encodeReel } from "@/components/reels/encodeReel";
import { framesOf, hitsOf, surveySource } from "@/components/reels/survey";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { briefPost, missingOf, type Brief } from "@/lib/reels/brief";
import type { Cut, EditPlan } from "@/lib/reels/edit";
import type { Habit, Shape, Wish } from "@/lib/reels/habit";
import { planEdits, refreshFacts, snapToBeats } from "@/lib/reels/planEdits";
import type { Reference } from "@/lib/reels/reference";
import { industryRule } from "@/lib/reels/refs";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { CompareStep } from "./CompareStep";
import { CutPanel, MusicPanel, WholePanel } from "./Panels";
import { MAX_CUTS, MAX_SOURCES, isVideo, mediaUrl, soundsOf, splitAt, type Project } from "./project";
import { BriefPanel, SourcesStep } from "./SourcesStep";
import type { Copied } from "./studio";
import { Timeline, type Picked } from "./Timeline";
import { usePlayer } from "./usePlayer";
import { useOpened, useProject } from "./useProject";

const SAVED = { saved: "저장됨", saving: "저장 중", failed: "저장하지 못했어요" } as const;
const STEPS = { sources: "자료", compare: "편집안", edit: "다듬기" } as const;
type Step = keyof typeof STEPS;
const NONE: EditPlan = { id: "", name: "", who: "", question: "", why: "", cuts: [], unused: [], notes: [] };
const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
type Job = { ratio: number } | { file: string } | { error: string; data?: Uint8Array; name?: string };

export function Editor({ first, connected, onClose }: { first: Project; connected: boolean; onClose: () => void }) {
  const { project, change, undo, redo, canUndo, canRedo, saved } = useProject(first);
  const { opened, lost } = useOpened(project);
  const [step, setStep] = useState<Step>(first.edit ? "edit" : first.plans.length ? "compare" : "sources");
  const [picked, setPicked] = useState<Picked>({ kind: "whole" });
  const [scale, setScale] = useState(70);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const [looking, setLooking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [over, setOver] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [refs, setRefs] = useState<Reference[]>([]);
  const [habit, setHabit] = useState<Habit | null>(null);
  const [recent, setRecent] = useState<Shape[]>([]);
  const stop = useRef(false);
  useEffect(() => () => void (stop.current = true), []);
  useEffect(() => void window.studio.refs().then(setRefs), []);

  const { brief, sources } = project;
  const shop = brief.shop.trim();
  useEffect(() => {
    let alive = true;
    void window.studio.habit(shop).then((h) => alive && setHabit(h));
    void window.studio.list().then((rows) => {
      const same = rows.filter((r) => r.id !== first.id && r.shop.trim() === shop).flatMap((r) => (r.shape ? [r.shape] : []));
      if (alive) setRecent(same.slice(0, 3));
    });
    return () => void (alive = false);
  }, [shop, first.id]);

  const edit = project.edit ?? NONE;
  const { cuts } = edit;
  const { canvas, t, length, playing, seek, toggle } = usePlayer({ project, edit, media: opened, off: job !== null || step !== "edit" });
  const planned = useMemo(() => planEdits({ brief, sources, refs, habit: habit ?? undefined }), [brief, sources, refs, habit]);
  const missing = missingOf(brief);
  const rule = industryRule(brief.industry);
  const banned = rule.medical ? medicalAdWords([project.post, ...cuts.flatMap((c) => c.texts.map((x) => x.text))].join("\n")) : [];
  const index = picked.kind === "cut" ? cuts.findIndex((c) => c.id === picked.id) : -1;
  const setCuts = useCallback((next: (cuts: Cut[]) => Cut[], key = "") => change((p) => (p.edit ? { ...p, edit: { ...p.edit, cuts: next(p.edit.cuts) } } : p), key), [change]);

  const onBrief = (part: Partial<Brief>, key: string) =>
    change((p) => {
      const next = { ...p.brief, ...part };
      return { ...p, brief: next, plans: p.plans.map((e) => refreshFacts(e, next)), edit: p.edit && refreshFacts(p.edit, next), post: p.post === briefPost(p.brief) ? briefPost(next) : p.post };
    }, key);

  async function add(get: () => Promise<Copied[]>) {
    setAdding(true);
    setNote(null);
    try {
      const copied = await get();
      const good: Source[] = [];
      const bad: string[] = [];
      // 영상은 화면을 옮겨 가며 재므로 하나씩
      for (const c of copied) {
        const s = c.file ? await surveySource(mediaUrl(project.id, c.file), c.file, c.name, isVideo(c.file)).catch(() => null) : null;
        if (s) good.push(s);
        else bad.push(c.name);
      }
      if (good.length) change((p) => ({ ...p, sources: [...p.sources, ...good].slice(0, MAX_SOURCES) }));
      const over = sources.length + good.length > MAX_SOURCES;
      const text = [bad.length ? `열 수 없는 파일이에요: ${bad.join(", ")}` : "", over ? `원본은 ${MAX_SOURCES}개까지 넣을 수 있어요.` : ""].filter(Boolean).join(" ");
      if (text) setNote({ bad: true, text });
    } catch {
      setNote({ bad: true, text: "파일을 가져오지 못했어요." });
    } finally {
      setAdding(false);
    }
  }
  const addFiles = () => void add(() => window.studio.pick(project.id, "media"));
  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    const files = [...e.dataTransfer.files];
    if (files.length) void add(() => window.studio.drop(project.id, files));
  }
  async function addMusic() {
    const [m] = await window.studio.pick(project.id, "music");
    if (!m) return;
    const beats = m.file ? await hitsOf(mediaUrl(project.id, m.file)) : null;
    if (!m.file || !beats) return setNote({ bad: true, text: `소리를 읽을 수 없는 파일이에요: ${m.name}` });
    setNote(null);
    change({ music: { file: m.file, name: m.name, volume: 0.6, beats } });
    setPicked({ kind: "music" });
  }

  async function look() {
    setNote(null);
    if (!connected) return setNote({ bad: true, text: "로그인이 필요해요. 왼쪽 아래 로그인을 눌러 주세요." });
    setLooking(true);
    try {
      const input = [];
      for (const s of sources) input.push({ id: s.id, kind: s.kind, length: s.length, frames: await framesOf(mediaUrl(project.id, s.id), s) });
      const r = await window.studio.look({ brief, sources: input });
      const { seen } = r;
      if (!seen) return setNote({ bad: true, text: r.error ?? "원본을 살펴보지 못했어요. 다시 눌러 주세요." });
      change((p) => ({
        ...p,
        sources: p.sources.map((s) => {
          const o = seen.find((x) => x.id === s.id);
          if (!o) return s;
          const { reveal, ...rest } = o;
          return { ...s, ...rest, moments: reveal === null ? s.moments : [...s.moments.filter((m) => m.kind !== "reveal"), { at: reveal, kind: "reveal" as const, note: "" }].sort((a, b) => a.at - b.at) };
        }),
      }));
      if (r.won !== undefined) setNote({ bad: false, text: `살펴보기 원가 ${r.won}원` });
    } catch {
      setNote({ bad: true, text: "원본을 살펴보지 못했어요. 다시 눌러 주세요." });
    } finally {
      setLooking(false);
    }
  }

  function makePlans(h: Habit | null) {
    const next = planEdits({ brief, sources, refs, habit: h ?? undefined }).plans;
    change((p) => ({ ...p, plans: p.music ? next.map((e) => snapToBeats(e, p.music?.beats ?? [])) : next, post: p.post || briefPost(p.brief) }));
    setStep("compare");
  }
  async function keepHabit(plan: string, wishes: Wish[], text: string): Promise<Habit | null> {
    if (!wishes.length && !text.trim()) return habit;
    const next: Habit = { shop, log: [...(habit?.log ?? []), { at: new Date().toISOString(), plan, wishes, note: text.trim() }] };
    setHabit(next);
    await window.studio.saveHabit(next);
    return next;
  }
  function pick(plan: EditPlan, wishes: Wish[], text: string) {
    void keepHabit(plan.id, wishes, text);
    change({ edit: plan });
    setPicked({ kind: "whole" });
    setStep("edit");
  }

  const remove = useCallback(() => {
    if (picked.kind === "cut") setCuts((all) => all.filter((c) => c.id !== picked.id));
    if (picked.kind === "music") change({ music: null });
    setPicked({ kind: "whole" });
  }, [picked, change, setCuts]);
  const split = useCallback(() => setCuts((all) => splitAt(all, t, isVideo) ?? all), [setCuts, t]);
  const copy = () =>
    setCuts((all) => {
      const n = all.findIndex((c) => picked.kind === "cut" && c.id === picked.id);
      return n < 0 ? all : [...all.slice(0, n + 1), { ...all[n], id: crypto.randomUUID() }, ...all.slice(n + 1)];
    });

  useEffect(() => {
    if (step !== "edit") return;
    const actOf = (e: KeyboardEvent): (() => void) | null => {
      const key = e.key.toLowerCase();
      if (e.ctrlKey) return key === "z" ? (e.shiftKey ? redo : undo) : key === "y" ? redo : null;
      const acts: Record<string, () => void> = { " ": toggle, s: split, delete: remove, backspace: remove, arrowleft: () => seek(t - 0.1), arrowright: () => seek(t + 0.1) };
      return acts[key] ?? null;
    };
    const onKey = (e: KeyboardEvent) => {
      const act = job || (e.target as HTMLElement).closest("input:not([type=range]), textarea, select") ? null : actOf(e);
      if (!act) return;
      e.preventDefault();
      act();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, job, undo, redo, toggle, split, remove, seek, t]);

  async function save(data: Uint8Array, name: string) {
    try {
      const file = await window.studio.exportVideo(name, data);
      setJob(file ? { file } : null);
    } catch {
      setJob({ error: "영상을 저장하지 못했어요.", data, name });
    }
  }
  async function make(plan: EditPlan, small: boolean, name: string) {
    stop.current = false;
    setJob({ ratio: 0 });
    try {
      const toneOf = (id: string) => sources.find((s) => s.id === id)?.tone ?? "#111111";
      const blob = await encodeReel({ edit: plan, media: opened, accent: project.accent, toneOf, scale: small ? 0.5 : 1, sounds: soundsOf(project, plan), onProgress: (ratio) => setJob({ ratio }), stopped: () => stop.current });
      if (blob) await save(new Uint8Array(await blob.arrayBuffer()), name);
      else setJob(null);
    } catch (e) {
      console.warn("[reels]", e);
      const message = e instanceof Error ? e.message : "";
      setJob({ error: /[가-힣]/.test(message) ? message : "영상을 만들지 못했어요. 다시 눌러 주세요." });
    }
  }
  const working = job !== null && "ratio" in job;
  const closeJob = () => (working ? void (stop.current = true) : setJob(null));
  const ready = cuts.length > 0 && cuts.every((c) => opened.has(c.source));
  const kept = cuts.some((c) => c.volume > 0 && sources.find((s) => s.id === c.source)?.hasSound);
  const sound = project.music ? (kept ? "찍힌 소리와 음악이 들어가요." : "음악이 들어가요.") : kept ? "찍힌 소리가 들어가요." : "소리 없는 영상 · 음악은 인스타에서 올릴 때";
  const warnings = [lost.length ? `작업 폴더에서 파일을 찾지 못했어요: ${lost.join(", ")}` : "", banned.length ? medicalAdNote(banned) : "", missing.length ? `빠진 정보: ${missing.map((m) => m.label).join(", ")}` : "", note?.bad ? note.text : ""].filter(Boolean);

  return (
    <div
      className="relative flex h-full flex-col"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setOver(false)}
      onDrop={onDrop}
    >
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line-soft px-4">
        <Button variant="ghost" size="sm" aria-label="작업 목록" onClick={onClose}>
          <Icon name="chevronLeft" />
        </Button>
        <input aria-label="작업 이름" value={project.name} maxLength={60} onChange={(e) => change({ name: e.target.value }, "name")} className="h-10 w-52 rounded-btn px-2 text-base font-bold hover:bg-subtle focus:bg-subtle focus:outline-none" />
        <span className={cn("w-20 text-sm", saved === "failed" ? "text-danger" : "text-muted")}>{SAVED[saved]}</span>
        <div className="mx-auto flex gap-1" role="tablist" aria-label="단계">
          {(Object.keys(STEPS) as Step[]).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={step === s} disabled={s === "compare" ? !project.plans.length : s === "edit" ? !project.edit : false} onClick={() => setStep(s)} className={cn("press h-10 rounded-btn px-4 text-base font-semibold disabled:text-line", step === s ? "bg-ink text-white" : "text-body hover:bg-subtle")}>
              {STEPS[s]}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" disabled={!canUndo} onClick={undo}>
          되돌리기
        </Button>
        <Button variant="ghost" size="sm" disabled={!canRedo} onClick={redo}>
          다시 하기
        </Button>
        {step === "edit" && (
          <>
            <Button variant="secondary" disabled={!ready || job !== null} onClick={() => void make(edit, true, `${project.name} 확인용`)}>
              확인용 영상
            </Button>
            <Button disabled={!ready || missing.length > 0 || banned.length > 0 || job !== null} onClick={() => void make(edit, false, project.name)}>
              영상 내보내기
            </Button>
          </>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="w-72 shrink-0 overflow-y-auto border-r border-line-soft">
          <BriefPanel brief={brief} onBrief={onBrief} />
        </aside>
        <div className="min-w-0 flex-1">
          {step === "sources" && (
            <SourcesStep
              project={project}
              lost={lost}
              adding={adding}
              looking={looking}
              note={note}
              onAdd={addFiles}
              onLook={() => void look()}
              onPlan={() => makePlans(habit)}
              onSource={(id, part, key) => change((p) => ({ ...p, sources: p.sources.map((s) => (s.id === id ? { ...s, ...part } : s)) }), key)}
              onDrop={(id) => change((p) => ({ ...p, sources: p.sources.filter((s) => s.id !== id), plans: [], edit: p.edit && { ...p.edit, cuts: p.edit.cuts.filter((c) => c.source !== id) } }))}
            />
          )}
          {step === "compare" && (
            <CompareStep
              project={project}
              planned={planned}
              recent={recent}
              busy={job !== null}
              onPick={pick}
              onSmall={(p) => void make(p, true, `${project.name} ${p.name}`)}
              onAgain={(wishes, text) => void keepHabit("", wishes, text).then(makePlans)}
            />
          )}
          {step === "edit" && (
            <div className="flex h-full flex-col">
              <div className="flex min-h-0 flex-1">
                <section className="flex min-w-0 flex-1 flex-col bg-subtle">
                  {warnings.length > 0 && (
                    <Notice tone="danger" className="m-3 mb-0 bg-surface">
                      {warnings.join(" / ")}
                    </Notice>
                  )}
                  <div className="relative min-h-0 flex-1">
                    <canvas ref={canvas} width={W} height={H} aria-label="릴스 미리 보기" className="absolute inset-5 mx-auto aspect-[9/16] h-[calc(100%-40px)] rounded-print shadow-object" />
                  </div>
                </section>
                <aside className="w-80 shrink-0 overflow-y-auto border-l border-line-soft">
                  {index >= 0 ? (
                    <CutPanel key={cuts[index].id} cut={cuts[index]} index={index} source={sources.find((s) => s.id === cuts[index].source)} sources={sources} onChange={(part, key) => setCuts((all) => all.map((c) => (c.id === cuts[index].id ? { ...c, ...part } : c)), key)} />
                  ) : picked.kind === "music" && project.music ? (
                    <MusicPanel music={project.music} onVolume={(volume) => change((p) => (p.music ? { ...p, music: { ...p.music, volume } } : p), "music")} onSnap={() => change((p) => (p.edit && p.music ? { ...p, edit: snapToBeats(p.edit, p.music.beats) } : p))} onDrop={remove} />
                  ) : (
                    <WholePanel project={project} edit={edit} sound={sound} onAccent={(accent) => change({ accent })} onPost={(post) => change({ post }, "post")} />
                  )}
                  {rule.medical && <p className="px-5 pb-5 text-sm text-muted">{MEDICAL_REVIEW_NOTE}</p>}
                </aside>
              </div>
              <div className="flex h-14 shrink-0 items-center gap-2 border-t border-line-soft px-4">
                <Button variant="secondary" size="sm" onClick={() => void addMusic()}>
                  음악 넣기
                </Button>
                <div className="mx-auto flex items-center gap-3">
                  <Button variant="secondary" size="sm" disabled={!cuts.length} onClick={toggle}>
                    {playing ? "멈춤" : "재생"}
                  </Button>
                  <span className="w-32 text-sm text-muted tabular-nums">
                    {clock(t)} / {clock(length)}
                  </span>
                </div>
                <Button variant="ghost" size="sm" disabled={splitAt(cuts, t, isVideo) === null} onClick={split}>
                  나누기
                </Button>
                <Button variant="ghost" size="sm" disabled={index < 0 || cuts.length >= MAX_CUTS} onClick={copy}>
                  복제
                </Button>
                <Button variant="ghost" size="sm" disabled={index < 0 && picked.kind !== "music"} onClick={remove}>
                  지우기
                </Button>
                <input type="range" aria-label="편집 띠 크기" min={20} max={160} step={5} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="w-24 accent-ink" />
              </div>
              <div className="h-60 shrink-0 border-t border-line-soft">
                <Timeline edit={edit} sources={sources} music={project.music} time={t} scale={scale} picked={picked} onPick={setPicked} onSeek={seek} onChange={setCuts} />
              </div>
            </div>
          )}
        </div>
      </div>

      {over && <div className="pointer-events-none absolute inset-0 z-50 border-4 border-brand-500 bg-brand-50/70" />}

      <Modal
        open={job !== null}
        onClose={closeJob}
        title={job === null || working ? "영상 만드는 중" : "file" in job ? "영상을 저장했어요" : "영상 내보내기"}
        footer={
          job === null ? null : working ? (
            <Button variant="secondary" onClick={closeJob}>
              취소
            </Button>
          ) : "file" in job ? (
            <>
              <Button variant="secondary" onClick={() => setJob(null)}>
                닫기
              </Button>
              <Button onClick={() => void window.studio.showFile(job.file)}>폴더 열기</Button>
            </>
          ) : "data" in job && job.data ? (
            <Button onClick={() => job.data && void save(job.data, job.name ?? project.name)}>다시 저장하기</Button>
          ) : null
        }
      >
        {job !== null && "ratio" in job && (
          <div className="space-y-2">
            <div className="h-2 overflow-hidden rounded-full bg-line-soft">
              <div className="h-full bg-brand-500" style={{ width: `${job.ratio * 100}%` }} />
            </div>
            <p className="text-sm text-muted tabular-nums">{Math.round(job.ratio * 100)}%</p>
          </div>
        )}
        {job !== null && "file" in job && <p className="text-sm break-all text-body">{job.file}</p>}
        {job !== null && "error" in job && <p className="text-base text-danger">{job.error}</p>}
      </Modal>
    </div>
  );
}
