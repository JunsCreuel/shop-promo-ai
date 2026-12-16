import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { medicalAdWords } from "@/components/auto-banner/medicalAd";
import { encodeReel } from "@/components/reels/encodeReel";
import { framesOf, hitsOf, surveySource } from "@/components/reels/survey";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { briefPost, missingOf, type Brief } from "@/lib/reels/brief";
import type { EditPlan } from "@/lib/reels/edit";
import type { Habit, Shape, Wish } from "@/lib/reels/habit";
import { applySeen } from "@/lib/reels/look";
import { changesOf, planEdits, snapToBeats } from "@/lib/reels/planEdits";
import type { Reference } from "@/lib/reels/reference";
import { industryRule } from "@/lib/reels/refs";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { CompareStep } from "./CompareStep";
import { EditStep } from "./EditStep";
import { SaveState, TextButton } from "./fields";
import { MAX_SOURCES, changeBrief, isVideo, mediaUrl, nextVersion, soundsOf, type Version } from "./project";
import { SourcesStep } from "./SourcesStep";
import { useStrips } from "./strip";
import type { Copied } from "./studio";
import { useOpened, type Work } from "./useProject";

const STEPS = { sources: "자료", compare: "편집안", edit: "다듬기" } as const;
type Step = keyof typeof STEPS;
const NONE: EditPlan = { id: "", name: "", who: "", question: "", why: "", cuts: [], unused: [], notes: [] };
type Job = { ratio: number } | { file: string } | { error: string; data?: Uint8Array; name?: string; version?: Version };

/** 릴스: 자료 → 편집안 둘 → 다듬기 */
export function Editor({ work, active, connected, ask, onBack }: { work: Work; active: boolean; connected: boolean; ask: string | null; onBack: () => void }) {
  const { project, change, stamp, undo, redo, canUndo, canRedo, saved, flush } = work;
  const { opened, lost } = useOpened(project);
  const [step, setStep] = useState<Step>(project.edit ? "edit" : project.plans.length ? "compare" : "sources");
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const [looking, setLooking] = useState(false);
  /** 편집안을 만든 뒤 자료를 새로 살펴봤다 (지금 편집은 그대로) */
  const [fresh, setFresh] = useState(false);
  const [changed, setChanged] = useState<Record<string, string[]> | null>(null);
  const [memoed, setMemoed] = useState(false);
  const [swap, setSwap] = useState<EditPlan | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [over, setOver] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [refs, setRefs] = useState<Reference[]>([]);
  const [habit, setHabit] = useState<Habit | null>(null);
  const [recent, setRecent] = useState<Shape[]>([]);
  const stop = useRef(false);
  useEffect(() => () => void (stop.current = true), []);
  // 참고 영상을 고치고 돌아오면 다시 읽는다
  useEffect(() => {
    if (active) void window.studio.refs().then(setRefs);
  }, [active]);

  const { id, brief, sources } = project;
  const strips = useStrips(id, sources);
  const shop = brief.shop.trim();
  useEffect(() => {
    let alive = true;
    void window.studio.habit(shop).then((h) => alive && setHabit(h));
    void window.studio.list().then((rows) => {
      const same = rows.filter((r) => r.id !== id && r.shop.trim() === shop).flatMap((r) => (r.shape ? [r.shape] : []));
      if (alive) setRecent(same.slice(0, 3));
    });
    return () => void (alive = false);
  }, [shop, id]);

  const edit = project.edit ?? NONE;
  const { cuts } = edit;
  const planned = useMemo(() => planEdits({ brief, sources, refs, habit: habit ?? undefined }), [brief, sources, refs, habit]);
  const missing = missingOf(brief);
  const banned = industryRule(brief.industry).medical ? medicalAdWords([project.post, ...cuts.flatMap((c) => c.texts.map((x) => x.text))].join("\n")) : [];
  const onBrief = useCallback((part: Partial<Brief>, key: string) => change((p) => changeBrief(p, part), key), [change]);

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
  async function addMusic(): Promise<boolean> {
    const [m] = await window.studio.pick(project.id, "music");
    if (!m) return false;
    const beats = m.file ? await hitsOf(mediaUrl(project.id, m.file)) : null;
    if (!m.file || !beats) {
      setNote({ bad: true, text: `소리를 읽을 수 없는 파일이에요: ${m.name}` });
      return false;
    }
    setNote(null);
    change({ music: { file: m.file, name: m.name, volume: 0.6, beats } });
    return true;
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
          return o ? applySeen(s, o) : s;
        }),
      }));
      setFresh(project.plans.length > 0);
      if (r.won !== undefined) setNote({ bad: false, text: `살펴보기 원가 ${r.won}원` });
    } catch {
      setNote({ bad: true, text: "원본을 살펴보지 못했어요. 다시 눌러 주세요." });
    } finally {
      setLooking(false);
    }
  }

  /** 편집안 둘을 다시 만든다. 다듬던 편집은 건드리지 않는다 */
  function makePlans(h: Habit | null) {
    const made = planEdits({ brief, sources, refs, habit: h ?? undefined }).plans;
    const beats = project.music?.beats ?? [];
    const next = project.music ? made.map((e) => snapToBeats(e, beats)) : made;
    const nameOf = (one: string) => {
      const s = sources.find((x) => x.id === one);
      return s ? s.shows || s.name : "";
    };
    const before = new Map(project.plans.map((p) => [p.id, p]));
    setChanged(before.size ? Object.fromEntries(next.map((e) => [e.id, changesOf(before.get(e.id) ?? e, e, nameOf)])) : null);
    setFresh(false);
    change((p) => ({ ...p, plans: next, post: p.post || briefPost(p.brief) }));
    setStep("compare");
  }
  async function keepHabit(wishes: Wish[], text: string): Promise<Habit> {
    const next: Habit = { shop, log: [...(habit?.log ?? []), { at: new Date().toISOString(), plan: "", wishes, note: text.trim() }] };
    setHabit(next);
    await window.studio.saveHabit(next);
    return next;
  }
  function start(plan: EditPlan) {
    setSwap(null);
    change({ edit: plan });
    setViewing(null);
    setStep("edit");
  }
  // 다듬던 편집이 처음 안과 다르면 바꾸기 전에 묻는다
  const touched = project.edit !== null && !project.plans.some((p) => JSON.stringify(p.cuts) === JSON.stringify(cuts));
  const pick = (plan: EditPlan) => (touched ? setSwap(plan) : start(plan));
  const sameAs = (n: number) => project.edit !== null && project.versions.some((v) => v.n === n) && nextVersion(project) === n;

  async function save(data: Uint8Array, name: string, version?: Version) {
    try {
      const file = await window.studio.exportVideo(name, data);
      setJob(file ? { file } : null);
      // 파일이 실제로 저장된 시안만 차수로 남긴다
      if (file && version) stamp((p) => (p.versions.some((v) => v.n === version.n) ? p : { ...p, versions: [...p.versions, version] }));
    } catch {
      setJob({ error: "영상을 저장하지 못했어요.", data, name, version });
    }
  }
  async function make(plan: EditPlan, small: boolean, name: string, version?: Version) {
    stop.current = false;
    setJob({ ratio: 0 });
    try {
      const toneOf = (one: string) => sources.find((s) => s.id === one)?.tone ?? "#111111";
      const blob = await encodeReel({ edit: plan, media: opened, accent: project.accent, toneOf, scale: small ? 0.5 : 1, sounds: soundsOf(project, plan), onProgress: (ratio) => setJob({ ratio }), stopped: () => stop.current });
      if (blob) await save(new Uint8Array(await blob.arrayBuffer()), name, version);
      else setJob(null);
    } catch (e) {
      console.warn("[reels]", e);
      const message = e instanceof Error ? e.message : "";
      setJob({ error: /[가-힣]/.test(message) ? message : "영상을 만들지 못했어요. 다시 눌러 주세요." });
    }
  }
  function makeDraft() {
    const n = nextVersion(project);
    const { accent, music, post } = project;
    void make(edit, true, `${project.name} ${n}차`, { n, at: new Date().toISOString(), edit, accent, music, brief, post });
  }
  const working = job !== null && "ratio" in job;
  const closeJob = () => (working ? void (stop.current = true) : setJob(null));
  const ready = cuts.length > 0 && cuts.every((c) => opened.has(c.source));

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
        <Button variant="ghost" size="sm" aria-label="홍보 건으로" onClick={onBack}>
          <Icon name="chevronLeft" />
        </Button>
        <p className="min-w-0 truncate text-base font-bold">{project.name}</p>
        <SaveState saved={saved} onRetry={() => void flush()} />
        <div className="mx-auto flex shrink-0 gap-1" role="tablist" aria-label="단계">
          {(Object.keys(STEPS) as Step[]).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={step === s} disabled={s === "compare" ? !project.plans.length : s === "edit" ? !project.edit : false} onClick={() => setStep(s)} className={cn("press h-10 rounded-btn px-4 text-base font-semibold whitespace-nowrap disabled:text-line", step === s ? "bg-ink text-white" : "text-body hover:bg-subtle")}>
              {STEPS[s]}
            </button>
          ))}
        </div>
        <TextButton disabled={!canUndo || viewing !== null} onClick={undo}>
          실행 취소
        </TextButton>
        <TextButton disabled={!canRedo || viewing !== null} onClick={redo}>
          다시 실행
        </TextButton>
        {step === "edit" && (
          <>
            <Button variant="secondary" size="sm" className="shrink-0 whitespace-nowrap" disabled={!ready || job !== null || viewing !== null} onClick={makeDraft}>
              검토용 MP4 저장
            </Button>
            <Button size="sm" className="shrink-0 whitespace-nowrap" disabled={!ready || missing.length > 0 || banned.length > 0 || job !== null || viewing !== null} onClick={() => void make(edit, false, project.name)}>
              영상 내보내기
            </Button>
          </>
        )}
      </header>

      <div className="min-h-0 flex-1">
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
            onShowPlans={() => setStep("compare")}
            onBrief={onBrief}
            onSource={(one, part, key) => change((p) => ({ ...p, sources: p.sources.map((s) => (s.id === one ? { ...s, ...part } : s)) }), key)}
            onDrop={(one) => change((p) => ({ ...p, sources: p.sources.filter((s) => s.id !== one), plans: [], edit: p.edit && { ...p.edit, cuts: p.edit.cuts.filter((c) => c.source !== one) } }))}
          />
        )}
        {step === "compare" && (
          <div className="flex h-full flex-col">
            {fresh && (
              <Notice className="m-4 mb-0">
                <div className="flex items-center gap-2">
                  <span className="flex-1 font-semibold">새 분석 결과가 있어요</span>
                  <TextButton onClick={() => makePlans(habit)}>편집안 다시 만들기</TextButton>
                  <TextButton onClick={() => setFresh(false)}>지금 편집안 유지</TextButton>
                </div>
              </Notice>
            )}
            <div className="min-h-0 flex-1">
              <CompareStep
                project={project}
                planned={planned}
                recent={recent}
                busy={job !== null}
                active={active}
                changed={changed}
                memoed={memoed}
                onPick={pick}
                onSmall={(p) => void make(p, true, `${project.name} ${p.name}`)}
                onMemo={(text) => void keepHabit([], text).then(() => setMemoed(true))}
                onAgain={(wishes) => void keepHabit(wishes, "").then(makePlans)}
                onBack={() => setStep("edit")}
              />
            </div>
          </div>
        )}
        {step === "edit" && (
          <EditStep
            work={work}
            edit={edit}
            media={opened}
            strips={strips}
            lost={lost}
            note={note?.bad ? note.text : ""}
            fresh={fresh}
            off={job !== null || !active}
            viewing={viewing}
            ask={ask}
            same={sameAs}
            onViewing={setViewing}
            onBrief={onBrief}
            onMusic={addMusic}
            onAgain={() => makePlans(habit)}
            onKeep={() => setFresh(false)}
          />
        )}
      </div>

      <Modal
        open={swap !== null}
        onClose={() => setSwap(null)}
        title="다듬던 편집을 이 안으로 바꿀까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSwap(null)}>
              취소
            </Button>
            <Button onClick={() => swap && start(swap)}>바꾸기</Button>
          </>
        }
      >
        <p className="text-base">
          {edit.name} → {swap?.name}
        </p>
      </Modal>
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
            <Button onClick={() => job.data && void save(job.data, job.name ?? project.name, job.version)}>다시 저장하기</Button>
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
