import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { medicalAdWords } from "@/components/auto-banner/medicalAd";
import { encodeReel } from "@/components/reels/encodeReel";
import { framesOf, hitsOf, surveySource } from "@/components/reels/survey";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { briefPost, missingOf, type Brief } from "@/lib/reels/brief";
import type { EditPlan } from "@/lib/reels/edit";
import { addFacts } from "@/lib/reels/facts";
import type { Habit, Shape, Wish } from "@/lib/reels/habit";
import { applySeen } from "@/lib/reels/look";
import { changesOf, planEdits, snapToBeats } from "@/lib/reels/planEdits";
import type { Reference } from "@/lib/reels/reference";
import { industryRule } from "@/lib/reels/refs";
import { byHand, plainCut, type Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { CompareStep } from "./CompareStep";
import { EditStep } from "./EditStep";
import { TextButton } from "./fields";
import { Mark } from "./icons";
import { MAX_SOURCES, changeBrief, isVideo, mediaUrl, nextVersion, soundsOf, type Version } from "./project";
import { SourcesStep } from "./SourcesStep";
import { useStrips } from "./strip";
import { IconButton, More, SaveMark, TopBar } from "./TopBar";
import type { Copied } from "./studio";
import { useOpened, type Work } from "./useProject";

const STEPS = { sources: "자료", compare: "편집안", edit: "다듬기" } as const;
type Step = keyof typeof STEPS;
const NONE: EditPlan = { id: "", name: "", who: "", question: "", why: "", cuts: [], unused: [], notes: [] };
type Job = { ratio: number } | { file: string; draft: boolean } | { error: string; data?: Uint8Array; name?: string; draft?: boolean; version?: Version };

/** 릴스: 자료 → 편집안 둘 → 다듬기 */
export function Editor({ work, active, connected, ask, onFix, onRefs, onBack }: { work: Work; active: boolean; connected: boolean; ask: string | null; /** 저장 창 열기 */ onFix: () => void; onRefs: () => void; onBack: () => void }) {
  const { project, change, stamp, undo, redo, canUndo, canRedo, saved } = work;
  const { opened, lost } = useOpened(project);
  const [want, setStep] = useState<Step>(project.edit ? "edit" : project.plans.length ? "compare" : "sources");
  // 실행 취소로 편집이나 편집안이 없어졌으면 앞 단계로
  const step: Step = want === "edit" && project.edit ? "edit" : want !== "sources" && project.plans.length ? "compare" : "sources";
  /** 새 안으로 바꿀 때마다 다듬기 화면을 새로 연다 */
  const [round, setRound] = useState(0);
  const [source, setSource] = useState("");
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

  const { id, brief, sources, focus } = project;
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
  const planned = useMemo(() => planEdits({ brief, sources, refs, habit: habit ?? undefined, focus }), [brief, sources, refs, habit, focus]);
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
      const text = [bad.length ? `열지 못한 파일: ${bad.join(", ")}` : "", over ? `자료 최대 ${MAX_SOURCES}개` : ""].filter(Boolean).join(" · ");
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
      setNote({ bad: true, text: `소리를 읽지 못한 파일: ${m.name}` });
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
      if (!seen) return setNote({ bad: true, text: r.error ?? "자료를 분석하지 못했어요. 다시 눌러 주세요." });
      change((p) => ({
        ...p,
        sources: p.sources.map((s) => {
          const o = seen.find((x) => x.id === s.id);
          return o ? applySeen(s, o) : s;
        }),
      }));
      setFresh(project.plans.length > 0);
      const kept = sources.filter((s) => s.hand?.length).length;
      setNote({ bad: false, text: [r.won !== undefined ? `분석 원가 ${r.won}원` : "분석 끝", kept ? `직접 고친 자료 ${kept}개는 그 값 유지` : ""].filter(Boolean).join(" · ") });
    } catch {
      setNote({ bad: true, text: "자료를 분석하지 못했어요. 다시 눌러 주세요." });
    } finally {
      setLooking(false);
    }
  }

  /** 편집안 둘을 다시 만든다. 다듬던 편집은 건드리지 않는다 */
  function makePlans(h: Habit | null) {
    const made = planEdits({ brief, sources, refs, habit: h ?? undefined, focus }).plans;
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
    change((p) => ({ ...p, edit: plan, post: p.post || briefPost(p.brief) }));
    setRound((n) => n + 1);
    setViewing(null);
    setStep("edit");
  }
  // 다듬던 편집이 처음 안과 다르면 바꾸기 전에 묻는다
  const touched = project.edit !== null && !project.plans.some((p) => JSON.stringify(p.cuts) === JSON.stringify(cuts));
  const pick = (plan: EditPlan) => (touched ? setSwap(plan) : start(plan));
  const sameAs = (n: number) => project.edit !== null && project.versions.some((v) => v.n === n) && nextVersion(project) === n;

  async function save(data: Uint8Array, name: string, draft: boolean, version?: Version) {
    try {
      const file = await window.studio.exportVideo(name, data);
      setJob(file ? { file, draft } : null);
      // 파일이 실제로 저장된 시안만 차수로 남긴다
      if (file && version) stamp((p) => (p.versions.some((v) => v.n === version.n) ? p : { ...p, versions: [...p.versions, version] }));
    } catch {
      setJob({ error: "영상 파일을 저장하지 못했어요. 저장할 폴더를 다시 골라 주세요.", data, name, draft, version });
    }
  }
  async function make(plan: EditPlan, small: boolean, name: string, version?: Version) {
    stop.current = false;
    setJob({ ratio: 0 });
    try {
      const toneOf = (one: string) => sources.find((s) => s.id === one)?.tone ?? "#111111";
      const blob = await encodeReel({ edit: plan, media: opened, accent: project.accent, toneOf, scale: small ? 0.5 : 1, sounds: soundsOf(project, plan), onProgress: (ratio) => setJob({ ratio }), stopped: () => stop.current });
      if (blob) await save(new Uint8Array(await blob.arrayBuffer()), name, small, version);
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
  /** 자동 제안을 쓰지 않고 자료를 차례로 놓고 시작 */
  const plain = { label: "편집안 없이 직접 편집", disabled: !sources.length, why: "사진 · 영상 필요", onClick: () => pick({ ...NONE, id: "plain", name: "직접 편집", cuts: sources.map(plainCut) }) };
  const working = job !== null && "ratio" in job;
  const closeJob = () => (working ? void (stop.current = true) : setJob(null));
  const ready = cuts.length > 0 && cuts.every((c) => opened.has(c.source));
  const canSave = ready && job === null && viewing === null;
  // 빠진 정보나 쓸 수 없는 말이 있으면 올릴 영상은 만들지 않는다
  const blocked = missing.length ? `${missing.map((m) => m.label).join(", ")} 필요` : banned.length ? "쓸 수 없는 문구 확인 필요" : "";
  const canExport = canSave && !blocked;
  const exportFull = () => void make(edit, false, project.name);
  const confirmed = project.versions.some((v) => v.ok && sameAs(v.n));
  const planReady = sources.length > 0 && Boolean(shop);
  const why = !sources.length ? "사진 · 영상 필요" : !shop ? "가게 이름 필요" : undefined;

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
      <TopBar
        back="홍보 건으로"
        onBack={onBack}
        shop={brief.shop}
        name={project.name}
        right={
          <>
            <IconButton label="실행 취소" disabled={!canUndo || viewing !== null} onClick={undo}>
              <Mark name="undo" />
            </IconButton>
            <IconButton label="다시 실행" disabled={!canRedo || viewing !== null} onClick={redo}>
              <Mark name="redo" />
            </IconButton>
            <SaveMark saved={saved} onFix={onFix} />
            {step === "sources" && (
              <>
                <Button disabled={!planReady} title={why} onClick={project.plans.length ? () => setStep("compare") : () => makePlans(habit)}>
                  {project.plans.length ? "편집안 보기" : "편집안 만들기"}
                  <Icon name="chevronRight" className="h-4 w-4" />
                </Button>
                <More items={[...(project.plans.length ? [{ label: "편집안 다시 만들기", onClick: () => makePlans(habit), disabled: !planReady, why }] : []), plain]} />
              </>
            )}
            {step === "compare" && <More items={[plain]} />}
            {step === "edit" && (
              <>
                {confirmed ? (
                  <Button disabled={!canExport} title={blocked || undefined} onClick={exportFull}>
                    영상 내보내기
                  </Button>
                ) : (
                  <Button disabled={!canSave} onClick={makeDraft}>
                    검토용 MP4 저장
                  </Button>
                )}
                <More items={[confirmed ? { label: "검토용 MP4 저장", onClick: makeDraft, disabled: !canSave } : { label: "영상 내보내기", onClick: exportFull, disabled: !canExport, why: blocked }]} />
              </>
            )}
          </>
        }
      >
        <div className="flex shrink-0" role="tablist" aria-label="단계">
          {(Object.keys(STEPS) as Step[]).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={step === s} disabled={s === "compare" ? !project.plans.length : s === "edit" ? !project.edit : false} onClick={() => setStep(s)} className={cn("press h-16 border-b-2 px-3 text-base whitespace-nowrap disabled:text-line", step === s ? "border-brand-500 font-bold text-ink" : "border-transparent text-body hover:text-ink")}>
              {STEPS[s]}
            </button>
          ))}
        </div>
      </TopBar>

      <div className="min-h-0 flex-1">
        {step === "sources" && (
          <SourcesStep
            project={project}
            picked={source}
            onPick={setSource}
            refs={planned.rhythm.used.length}
            lost={lost}
            adding={adding}
            looking={looking}
            note={note}
            onAdd={addFiles}
            onLook={() => void look()}
            onRefs={onRefs}
            onFocus={(text) => change({ focus: text }, "focus")}
            onBrief={onBrief}
            onSource={(one, part, key) => change((p) => ({ ...p, sources: p.sources.map((s) => (s.id === one ? byHand(s, part) : s)) }), key)}
            onDrop={(one) => change((p) => ({ ...p, sources: p.sources.filter((s) => s.id !== one), plans: [], edit: p.edit && { ...p.edit, cuts: p.edit.cuts.filter((c) => c.source !== one) } }))}
          />
        )}
        {step === "compare" && (
          <div className="flex h-full flex-col">
            {fresh && (
              <div role="status" className="mx-4 mt-4 flex rounded-btn bg-subtle p-1">
                <TextButton onClick={() => makePlans(habit)}>새 분석 결과 보기</TextButton>
                <TextButton onClick={() => setFresh(false)}>지금 편집안 유지</TextButton>
              </div>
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
                onAdd={(plan, keys) => change((p) => ({ ...p, plans: p.plans.map((e) => (e.id === plan ? addFacts(e, p.brief, keys, p.sources) : e)) }))}
                onBack={() => setStep("edit")}
              />
            </div>
          </div>
        )}
        {/* 다른 단계에 다녀와도 고른 장면과 재생 위치가 남게 열어 둔다 */}
        {project.edit && (
          <div hidden={step !== "edit"} className="h-full">
            <EditStep
              key={round}
              work={work}
              edit={edit}
              media={opened}
              strips={strips}
              lost={lost}
              note={note?.bad ? note.text : ""}
              fresh={fresh}
              off={job !== null || !active || step !== "edit"}
              viewing={viewing}
              ask={ask}
              same={sameAs}
              onViewing={setViewing}
              onBrief={onBrief}
              onMusic={addMusic}
              onAgain={() => makePlans(habit)}
              onKeep={() => setFresh(false)}
            />
          </div>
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
        title={job === null || working ? "영상 만드는 중" : "file" in job ? (job.draft ? "검토용 MP4 저장됨" : "영상 저장됨") : "영상 저장 실패"}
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
            <Button onClick={() => job.data && void save(job.data, job.name ?? project.name, job.draft ?? false, job.version)}>다시 저장</Button>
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
        {job !== null && "file" in job && (
          <p className="text-sm break-all text-body">
            <span className="font-semibold text-ink">저장 위치</span> {job.file}
          </p>
        )}
        {job !== null && "error" in job && <p className="text-base text-danger">{job.error}</p>}
      </Modal>
    </div>
  );
}
