import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { medicalAdWords, MEDICAL_REVIEW_NOTE } from "@/components/auto-banner/medicalAd";
import { H, W, loadReelFont, textAreas, type ReelMedia } from "@/components/reels/drawReel";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { missingOf, type Brief } from "@/lib/reels/brief";
import { cutAt, cutStart, place, type Cut, type EditPlan, type FactKey } from "@/lib/reels/edit";
import { absentFacts, addFacts, factName, oddFigures, oddTexts } from "@/lib/reels/facts";
import { repeats as likeRecent, shapeOf, type Wish } from "@/lib/reels/habit";
import { changesOf, snapToBeats } from "@/lib/reels/planEdits";
import { industryRule } from "@/lib/reels/refs";
import { plainCut, type Source } from "@/lib/reels/source";
import { repeatsIn } from "@/lib/reels/views";
import { cn } from "@/lib/utils/cn";
import { Go, IconButton, More, Plain } from "./controls";
import { Drafts } from "./Drafts";
import { clock } from "./fields";
import { Film } from "./Film";
import { Mark } from "./icons";
import { MAX_CUTS, chosen, isVideo, moveCut, nextVersion, plainEdit, splitAt, type Ask, type Project, type Version } from "./project";
import { MusicTool, PostTool, ReviewTool, type Check } from "./Review";
import { keepSpot, spotOf } from "./spot";
import type { Frames } from "./frames";
import { FrameTool, SoundTool, SwapTool, TextTool, TimeTool, ToneTool, sameShot, shotOf, type Shot } from "./Tools";
import { useExport } from "./useExport";
import type { Planner } from "./usePlanner";
import { useNews } from "./useNews";
import { usePlayer } from "./usePlayer";
import type { Work } from "./useProject";

type Tool = "swap" | "text" | "time" | "frame" | "tone" | "sound" | "music" | "post" | "review";
const SCENE: readonly { id: Tool; label: string }[] = [
  { id: "swap", label: "화면 교체" },
  { id: "text", label: "자막" },
  { id: "time", label: "길이" },
  { id: "frame", label: "구도" },
  { id: "tone", label: "색감" },
  { id: "sound", label: "촬영 소리" },
];
/** 자막이 다 떠오른 때부터 보이게 */
const SHOWN = 0.25;
/** 거래 조건에서 온 자막을 지우거나 손으로 고치면 그 조건은 저절로 다시 넣지 않는다 */
const own = (e: EditPlan, fact: FactKey | undefined): EditPlan => (fact && !e.cuts.some((c) => c.texts.some((x) => x.fact === fact)) ? { ...e, dropped: [...new Set([...(e.dropped ?? []), fact])] } : e);
const editCut =
  (one: string, part: (c: Cut) => Cut) =>
  (e: EditPlan): EditPlan => ({ ...e, cuts: e.cuts.map((c) => (c.id === one ? part(c) : c)) });

type ReelProps = {
  work: Work;
  edit: EditPlan;
  media: ReadonlyMap<string, ReelMedia>;
  frames: Frames;
  planner: Planner;
  /** 다른 화면을 보는 중 */
  off: boolean;
  connected: boolean;
  /** 밖에서 누른 수정 요청 */
  ask: string | null;
  bar: (right: ReactNode) => ReactNode;
  onFact: (name: keyof Brief) => void;
  onGet: () => void;
  onRefs: () => void;
  /** 다른 초안으로 바꾼다 */
  onStart: (plan: EditPlan) => void;
};

/** 릴스: 세로 화면과 실제 장면 띠. 고른 것에 쓰는 도구만 옆에 열린다 */
export function Reel({ work, edit: live, media, frames, planner, off, connected, ask, bar, onFact, onGet, onRefs, onStart }: ReelProps) {
  const { project, change, stamp, undo, redo, canUndo, canRedo } = work;
  const { brief, sources, versions, id } = project;
  const [spot] = useState(() => spotOf(id));
  const [viewing, setViewing] = useState<number | null>(null);
  const [wanted, setPicked] = useState(spot.cut ?? "");
  const [tool, setTool] = useState<Tool | null>(null);
  const [line, setLine] = useState(0);
  const [drafts, setDrafts] = useState(false);
  const [swap, setSwap] = useState<EditPlan | null>(null);
  const [toast, setToast] = useState<{ text: string; back: boolean } | null>(null);
  /** 화면 교체: 처음 화면과 넣어 보는 화면, 큰 화면에 보일 쪽 */
  const [trial, setTrial] = useState<{ cut: string; before: Shot; after: Shot | null; side: "before" | "after" } | null>(null);
  /** 자막 · 소리 줄 펼침, 앱 버튼 자리 표시, 색감 보정 전 보기 */
  const [tracks, setTracks] = useState(true);
  const [guide, setGuide] = useState(true);
  const [raw, setRaw] = useState(false);
  const old = viewing === null ? null : (versions.find((v) => v.n === viewing) ?? null);
  const locked = old !== null;
  const mine = old?.edit ?? live;
  const edit = useMemo<EditPlan>(() => {
    const shot = trial && (trial.side === "before" ? trial.before : trial.after);
    if (raw && tool === "tone") return editCut(wanted, (c) => ({ ...c, tone: undefined }))(mine);
    return shot && tool === "swap" && !locked ? editCut(trial.cut, (c) => ({ ...c, ...shot }))(mine) : mine;
  }, [mine, trial, tool, locked, raw, wanted]);
  const shown = useMemo<Project>(() => (old ? { ...project, accent: old.accent, music: old.music } : project), [project, old]);
  const nameOf = (one: string) => {
    const s = sources.find((x) => x.id === one);
    return s ? s.shows || (s.kind === "video" ? "영상" : "사진") : "삭제한 자료";
  };
  const job = useExport(project, media, stamp, nameOf);
  const { canvas, t, length, playing, seek, toggle, playPart } = usePlayer({ project: shown, edit, media, off: off || drafts || job.busy, start: spot.t ?? SHOWN });
  const { cuts } = edit;
  const here = cutAt(edit, t);
  // 고른 장면이 없어졌으면(되돌리기 · 다른 시안) 지금 보이는 장면
  const found = cuts.findIndex((c) => c.id === wanted);
  const index = found >= 0 ? found : here.index;
  const cut = cuts[index];
  const pickedId = cut?.id ?? "";
  const sourceOf = (c: Cut | undefined) => sources.find((s) => s.id === c?.source);
  const lengthOf = (one: string) => sources.find((s) => s.id === one)?.length ?? 0;
  const say = useCallback((text: string, back = true) => setToast({ text, back }), []);
  const news = useNews(project, stamp, connected && !off, (text) => say(text, false));
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!playing && viewing === null) keepSpot(id, { t, cut: pickedId });
  }, [id, t, pickedId, playing, viewing]);

  // ── 자막이 놓인 자리 (누르면 그 자막)
  const [areas, setAreas] = useState<{ key: string; list: ReturnType<typeof textAreas> }>({ key: "", list: [] });
  useEffect(() => {
    if (playing) return;
    let alive = true;
    void loadReelFont(edit.cuts.flatMap((c) => c.texts.map((x) => x.text)).join(" ")).then(() => {
      const g = document.createElement("canvas").getContext("2d");
      if (alive && g) setAreas({ key: edit.cuts[cutAt(edit, t).index]?.id ?? "", list: textAreas(g, edit, media, t) });
    });
    return () => void (alive = false);
  }, [edit, media, t, playing]);

  // ── 도구 열고 닫기. 닫으면 열었던 것으로 초점이 돌아가고, 보던 때와 고른 장면은 그대로
  const opener = useRef<HTMLElement | null>(null);
  /** 화면 교체를 열 때 보던 자리. 넣어 본 장면을 재생한 뒤 · 교체한 뒤 · 닫은 뒤 이리로 돌아온다 */
  const back = useRef<number | null>(null);
  const goBack = () => {
    if (back.current !== null) seek(back.current);
  };
  const jump = (to: number) => {
    if (back.current !== null) back.current = to;
    seek(to);
  };
  const open = (next: Tool, focus?: string) => {
    const at = document.activeElement;
    if (at instanceof HTMLElement && !at.closest("[data-tool]")) opener.current = at;
    setTool(next);
    if (focus) setTimeout(() => document.getElementById(focus)?.focus(), 40);
  };
  const openOther = (next: Tool) => {
    if (tool === "swap") goBack();
    back.current = null;
    setTrial(null);
    setRaw(false);
    open(next);
  };
  const close = () => {
    if (tool === "swap") goBack();
    back.current = null;
    setTool(null);
    setTrial(null);
    setRaw(false);
    const last = opener.current;
    setTimeout(() => (last?.isConnected ? last : document.querySelector<HTMLElement>("[data-scene][aria-pressed=true]"))?.focus(), 0);
  };
  const startSwap = (c: Cut, at = t) => {
    back.current = at;
    setTrial({ cut: c.id, before: shotOf(c), after: null, side: "before" });
    open("swap");
  };
  const pick = (next: string) => {
    setPicked(next);
    setLine(0);
    const c = live.cuts.find((x) => x.id === next);
    if (tool === "swap" && c && trial?.cut !== next) setTrial({ cut: next, before: shotOf(c), after: null, side: "before" });
    if (tool === "music" || tool === "post") setTool(null);
  };
  const openText = (c: string, n: number) => {
    if (locked) return;
    const i = live.cuts.findIndex((x) => x.id === c);
    const x = live.cuts[i]?.texts[n];
    setPicked(c);
    setLine(n);
    setTrial(null);
    if (x && (here.index !== i || here.local < x.from)) seek(cutStart(live, i) + x.from + SHOWN);
    open("text", `caption-${n}`);
  };

  const setEdit = useCallback((next: (e: EditPlan) => EditPlan, key = "") => change((p) => (p.edit ? { ...p, edit: next(p.edit) } : p), key), [change]);
  const setCuts = useCallback((next: (cuts: Cut[]) => Cut[], key = "") => setEdit((e) => ({ ...e, cuts: next(e.cuts) }), key), [setEdit]);
  const setCut = (part: Partial<Cut>, key?: string) => cut && setEdit(editCut(cut.id, (c) => ({ ...c, ...part })), key);

  /** 교체할 장면만 바로 재생 */
  const replay = () => {
    if (!cut) return;
    const at = cutStart(edit, index);
    playPart(at, at + cut.seconds, back.current ?? at);
  };
  const tryShot = (after: Shot) => {
    setTrial((now) => (now ? { ...now, after, side: "after" } : now));
    replay();
  };
  const showSide = (side: "before" | "after") => {
    setTrial((now) => (now ? { ...now, side } : now));
    // 재생 중이면 같은 자리에서 이어서 견준다
    if (!playing) replay();
  };
  const commitSwap = () => {
    if (!trial?.after) return;
    const { after } = trial;
    setEdit(editCut(trial.cut, (c) => ({ ...c, ...after })));
    goBack();
    say(`장면 ${index + 1} 화면 교체됨`);
  };

  const remove = useCallback(() => {
    const n = live.cuts.findIndex((c) => c.id === pickedId);
    if (locked || n < 0) return;
    setCuts((all) => all.filter((c) => c.id !== pickedId));
    setPicked((live.cuts[n + 1] ?? live.cuts[n - 1])?.id ?? "");
    setTool(null);
    setTrial(null);
    say(`장면 ${n + 1} 제외됨`);
  }, [locked, live, pickedId, setCuts, say]);
  const split = useCallback(() => setCuts((all) => splitAt(all, t, isVideo) ?? all), [setCuts, t]);
  const move = (by: -1 | 1) => setCuts((all) => moveCut(all, index, by < 0 ? index - 1 : index + 2));
  const addScene = () => {
    const ready = chosen(project);
    const s = ready.find((o) => !live.cuts.some((c) => c.source === o.id)) ?? ready[0];
    if (!s) return;
    const one = plainCut(s);
    setCuts((all) => [...all.slice(0, index + 1), one, ...all.slice(index + 1)]);
    setPicked(one.id);
    seek(cutStart(live, index + 1) + SHOWN);
    startSwap(one, cutStart(live, index + 1) + SHOWN);
  };

  const keysOff = off || drafts || job.open;
  useEffect(() => {
    if (keysOff) return;
    const onKey = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      // 글을 치는 중(한글 조합 포함)이거나 키보드로 버튼을 고른 때는 영상 단축키를 쓰지 않는다
      if (e.isComposing || e.ctrlKey || e.altKey || at.closest("input:not([type=range]), textarea, select, dialog, [role=slider], [data-pop]")) return;
      if (e.key === " " && at.closest("button, summary, [role=button]") && at.matches(":focus-visible")) return;
      const acts: Record<string, () => void> = { " ": toggle, arrowleft: () => seek(t - 0.1), arrowright: () => seek(t + 0.1), ...(locked ? {} : { s: split, delete: remove, backspace: remove }) };
      const act = acts[e.key.toLowerCase()];
      if (!act) return;
      e.preventDefault();
      act();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keysOff, locked, toggle, split, remove, seek, t]);

  // ── 수정 요청
  /** 요청에 적힌 장면을 지금 편집에서 연다. 그 장면이 없어졌으면 그때 시안으로 */
  const goTo = useCallback(
    (a: Ask) => {
      setTrial(null);
      setTool("review");
      if (a.at === null) return;
      const then = versions.find((v) => v.n === a.version)?.edit;
      const n = live.cuts.findIndex((c) => c.id === a.cut);
      if (n >= 0 && then) {
        setViewing(null);
        const before = then.cuts.findIndex((c) => c.id === a.cut);
        seek(cutStart(live, n) + Math.min(live.cuts[n].seconds - 0.05, Math.max(0, a.at - cutStart(then, before))));
        setPicked(live.cuts[n].id);
      } else {
        setViewing(a.version);
        seek(a.at);
      }
    },
    [versions, live, seek],
  );
  const [went, setWent] = useState<string | null>(null);
  useEffect(() => {
    if (!ask || ask === went) return;
    const a = project.asks.find((x) => x.id === ask);
    const timer = setTimeout(() => {
      setWent(ask);
      if (a) goTo(a);
    }, 0);
    return () => clearTimeout(timer);
  }, [ask, went, project.asks, goTo]);

  /** 지금 편집이 그 시안과 같은 모습인지 */
  const same = (n: number) => versions.some((v) => v.n === n) && nextVersion(project) === n;
  const lastTwo = versions.slice(-2);
  const changed = lastTwo.length === 2 ? changesOf(lastTwo[0].edit, lastTwo[1].edit, nameOf) : [];

  // ── 올리기 전에 맞춰 볼 것
  const rule = industryRule(brief.industry);
  const missing = missingOf(brief);
  const absent = absentFacts(live, brief);
  const odd = oddTexts(live, brief);
  const twice = repeatsIn(live, lengthOf);
  const banned = rule.medical ? medicalAdWords([project.post, ...live.cuts.flatMap((c) => c.texts.map((x) => x.text))].join("\n")) : [];
  const checks: Check[] = [
    ...missing.map((m) => ({ key: m.key, text: `${m.label} 없음`, acts: [{ label: `${m.label} 입력`, onClick: () => onFact(m.key) }] })),
    ...absent.map((k) => ({
      key: `absent-${k}`,
      text: `영상에 없는 정보: ${factName(k, brief)}`,
      acts: [
        { label: `${factName(k, brief)} 자막 추가`, onClick: () => setEdit((e) => addFacts(e, brief, [k], sources)) },
        { label: "영상에 넣지 않기", onClick: () => setEdit((e) => ({ ...e, dropped: [...new Set([...(e.dropped ?? []), k])] })) },
      ],
    })),
    ...odd.map((o) => ({ key: `odd-${o.index}-${o.text}`, text: `장면 ${o.index + 1} 자막, 거래 조건과 다른 값: ${o.text}`, acts: [{ label: `장면 ${o.index + 1} 자막 열기`, onClick: () => openText(live.cuts[o.index].id, Math.max(0, live.cuts[o.index].texts.findIndex((x) => x.text === o.text))) }] })),
    ...twice.map((r) => ({
      key: `again-${r.index}`,
      text: `장면 ${r.index + 1}, 장면 ${r.of + 1}과 같은 화면`,
      acts: [
        {
          label: `장면 ${r.index + 1} 화면 교체`,
          onClick: () => {
            setPicked(live.cuts[r.index].id);
            seek(cutStart(live, r.index) + SHOWN);
            startSwap(live.cuts[r.index], cutStart(live, r.index) + SHOWN);
          },
        },
        { label: "반복 유지", onClick: () => setEdit(editCut(live.cuts[r.index].id, (c) => ({ ...c, again: true }))) },
      ],
    })),
    ...(banned.length ? [{ key: "banned", text: `의료광고에 쓸 수 없는 말: ${banned.join(", ")}`, acts: [] }] : []),
  ];
  const count = project.asks.filter((a) => !a.done).length + absent.length + odd.length + (banned.length ? 1 : 0);

  // ── 저장하고 내보내기
  const ready = live.cuts.length > 0 && live.cuts.every((c) => media.has(c.source)) && !job.busy && !locked;
  const turn = nextVersion(project);
  /** 지금 편집을 그대로 남긴 시안. 이미 남긴 것과 같으면 그 시안 */
  const fresh = (): Version => {
    const { accent, music, post } = project;
    return versions.find((v) => v.n === turn) ?? { n: turn, at: new Date().toISOString(), edit: live, accent, music, brief, post };
  };
  const draft = () => void job.make(live, true, `${project.name} ${turn}차 검토용`, fresh());
  const full = () => {
    if (missing.length || banned.length) {
      openOther("review");
      say("올리기 전 확인할 항목 있음", false);
    } else void job.make(live, false, `${project.name} 최종`);
  };
  const confirmed = versions.some((v) => v.ok && same(v.n));
  const saves = { draft: { label: "검토용 MP4 저장", onClick: draft, disabled: !ready }, full: { label: "올릴 영상 저장", onClick: full, disabled: !ready } };
  const [first, second] = confirmed ? [saves.full, saves.draft] : [saves.draft, saves.full];
  const addMusic = () => void planner.addMusic().then((ok) => ok && open("music"));

  // ── 초안 바꾸기. 손으로 고친 편집이면 먼저 묻는다
  const all = [...project.plans, plainEdit(chosen(project))];
  const bare = (e: EditPlan) => JSON.stringify(e.cuts.map((c) => ({ ...c, id: "" })));
  const startFrom = (plan: EditPlan) => {
    setSwap(null);
    setDrafts(false);
    setTrial(null);
    setTool(null);
    onStart(plan);
  };
  const choose = (plan: EditPlan) => (all.some((p) => bare(p) === bare(live)) ? startFrom(plan) : setSwap(plan));

  const usable = cut !== undefined && !locked;
  return (
    <div className="flex h-full flex-col">
      {bar(
        <>
          <Plain on={tool === "review"} aria-expanded={tool === "review"} onClick={() => (tool === "review" ? close() : openOther("review"))}>
            검토
            {count > 0 && <span className={cn("min-w-5 rounded-full px-1 text-center text-xs leading-5 font-bold tabular-nums", tool === "review" ? "bg-white text-ink" : "bg-ink text-white")}>{count}</span>}
          </Plain>
          <Go quiet={tool === "swap"} className="px-4!" disabled={first.disabled} onClick={first.onClick}>
            <Icon name="download" className="h-4 w-4" />
            {first.label}
          </Go>
          <More items={[second, { label: "인스타 글", onClick: () => openOther("post") }, { label: "초안 비교", onClick: () => setDrafts(true), disabled: !chosen(project).length }, project.music ? { label: "음악 조절", onClick: () => openOther("music") } : { label: "음악 추가", onClick: addMusic }]} />
        </>,
      )}
      <div className="relative min-h-0 flex-1 bg-line-soft">
        <div style={{ right: tool ? PANEL : 0 }} className="absolute top-3 bottom-3 left-0 grid place-items-center [container-type:size]">
          <div className="relative" style={{ aspectRatio: "9 / 16", height: "min(100cqh, 100cqw * 16 / 9)" }}>
            <canvas ref={canvas} width={W} height={H} aria-label="릴스 미리 보기" className="block h-full w-full rounded-print bg-ink" />
            {usable && tool && tool !== "text" && here.index === index && SCENE.some((s) => s.id === tool) && <span aria-hidden className="pointer-events-none absolute inset-0 rounded-print ring-3 ring-brand-500" />}
            {trial && tool === "swap" && here.index === index && (
              <span role="status" className="pointer-events-none absolute top-2 left-2 z-10 rounded-btn bg-ink/80 px-2.5 py-1 text-sm font-semibold text-white">
                {trial.side === "before" ? "교체 전" : sameShot(shotOf(live.cuts[index]), trial.after ?? trial.before) ? "교체됨" : "교체 미리보기"}
              </span>
            )}
            {guide && (tool === "text" || tool === "frame") && <Guide />}
            {tool === "frame" && usable && !playing && here.index === index && <Drag cut={cut} source={sourceOf(cut)} onFrame={(frame, key) => setCut({ frame }, key)} />}
            {cuts.length > 0 && !playing && !locked && tool !== "swap" && tool !== "frame" && (
              <button
                type="button"
                aria-label={`장면 ${here.index + 1} 화면 교체`}
                onClick={() => {
                  const c = live.cuts[here.index];
                  setPicked(c.id);
                  startSwap(c);
                }}
                className="group absolute inset-0 rounded-print"
              >
                <span className="absolute top-2 right-2 rounded-btn bg-ink/75 px-2 py-1 text-xs font-semibold text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">화면 교체</span>
              </button>
            )}
            {!playing &&
              !locked &&
              areas.key === cuts[here.index]?.id &&
              areas.list.map((a) => {
                const on = tool === "text" && here.index === index && a.n === line;
                return <button key={a.n} type="button" aria-label={`자막 고치기: ${cuts[here.index].texts[a.n]?.text ?? ""}`} onClick={() => openText(cuts[here.index].id, a.n)} className={cn("absolute rounded-print", on ? "ring-3 ring-brand-500" : "hover:ring-2 hover:ring-white")} style={{ left: `${(a.x0 / W) * 100}%`, width: `${((a.x1 - a.x0) / W) * 100}%`, top: `${(a.y0 / H) * 100}%`, height: `${((a.y1 - a.y0) / H) * 100}%` }} />;
              })}
          </div>
        </div>
        {old ? (
          <div role="status" className="absolute top-3 left-4 z-10 flex items-center rounded-btn bg-surface py-1 pr-1 pl-4 text-sm">
            <b>{old.n}차 시안</b>
            <Plain className="ml-2" onClick={() => setViewing(null)}>
              지금 편집으로
            </Plain>
          </div>
        ) : (
          planner.fresh && (
            <div role="status" className="absolute top-3 left-4 z-10 flex items-center rounded-btn bg-surface p-1 text-sm">
              <Plain
                onClick={() => {
                  planner.makePlans();
                  setDrafts(true);
                }}
              >
                새 분석으로 만든 초안 보기
              </Plain>
              <IconButton label="새 분석 알림 닫기" onClick={planner.keep}>
                <Icon name="x" className="h-4 w-4" />
              </IconButton>
            </div>
          )
        )}
        {(planner.lost.length > 0 || planner.note) && (
          <p role="alert" className="absolute top-16 left-4 z-10 max-w-64 rounded-btn bg-surface px-4 py-2 text-sm break-all text-danger">
            {planner.note || `작업 폴더에서 찾지 못했어요: ${planner.lost.join(", ")}`}
          </p>
        )}
        {tool === "swap" && usable && trial && <SwapTool project={id} index={index} cut={live.cuts[index]} edit={live} sources={sources} frames={frames} local={here.index === index ? here.local : 0} before={trial.before} after={trial.after} side={trial.side} done={trial.after !== null && sameShot(shotOf(live.cuts[index]), trial.after)} onTry={tryShot} onSide={showSide} onSwap={commitSwap} onGet={onGet} onClose={close} />}
        {tool === "text" && usable && (
          <TextTool
            guide={guide}
            onGuide={setGuide}
            index={index}
            cut={cut}
            line={line}
            onLine={setLine}
            onChange={setCut}
            onOwn={(n, text, fact) => setEdit((e) => own(editCut(cut.id, (c) => ({ ...c, texts: c.texts.map((x, k) => (k === n ? { ...x, text, fact: undefined } : x)) }))(e), fact), `text-${cut.id}-${n}`)}
            onDrop={(n) => {
              setEdit((e) => own(editCut(cut.id, (c) => ({ ...c, texts: c.texts.filter((_, k) => k !== n) }))(e), e.cuts.find((c) => c.id === cut.id)?.texts[n]?.fact));
              say("자막 삭제됨");
            }}
            onClose={close}
          />
        )}
        {tool === "time" && usable && <TimeTool index={index} cut={cut} edit={live} source={sourceOf(cut)} frames={frames} onChange={setCut} onClose={close} />}
        {tool === "tone" && usable && <ToneTool index={index} cut={live.cuts[index]} last={live.cuts[index - 1]} project={id} sources={sources} frames={frames} raw={raw} onRaw={setRaw} onChange={setCut} onClose={close} />}
        {tool === "frame" && usable && <FrameTool index={index} cut={cut} source={sourceOf(cut)} onChange={setCut} onClose={close} />}
        {tool === "sound" && usable && <SoundTool key={cut.id} project={id} index={index} cut={cut} source={sourceOf(cut)} onChange={setCut} onClose={close} />}
        {tool === "music" && project.music && (
          <MusicTool
            music={project.music}
            kept={live.cuts.some((c) => c.volume > 0 && sourceOf(c)?.hasSound)}
            onVolume={(volume) => change((p) => (p.music ? { ...p, music: { ...p.music, volume } } : p), "music")}
            onUnder={(under) => change((p) => (p.music ? { ...p, music: { ...p.music, under } } : p))}
            onSnap={() => change((p) => (p.edit && p.music ? { ...p, edit: snapToBeats(p.edit, p.music.beats) } : p))}
            onDrop={() => {
              change({ music: null });
              close();
              say("음악 삭제됨");
            }}
            onClose={close}
          />
        )}
        {tool === "post" && <PostTool project={project} brief={brief} odd={oddFigures(project.post, brief)} note={rule.medical ? MEDICAL_REVIEW_NOTE : undefined} onAccent={(accent) => change({ accent })} onPost={(post) => change({ post }, "post")} onClose={close} />}
        {tool === "review" && (
          <ReviewTool
            project={project}
            frames={frames}
            checks={checks}
            viewing={viewing}
            same={(n) => viewing === n || (viewing === null && same(n))}
            time={t}
            changed={changed}
            turn={turn}
            news={news}
            onShare={ready ? () => void job.share(fresh()) : undefined}
            onView={setViewing}
            onBack={(v) => {
              change({ edit: v.edit, accent: v.accent, music: v.music });
              setViewing(null);
              say(`${v.n}차 시안으로 되돌림`);
            }}
            onOk={(n, ok) => stamp((p) => ({ ...p, versions: p.versions.map((v) => (v.n === n ? { ...v, ok: ok ? new Date().toISOString() : undefined, okBy: undefined } : v)) }))}
            onAdd={(version, at, text) => {
              const one: Ask = { id: crypto.randomUUID(), version, at, cut: at === null ? null : (cuts[cutAt(edit, at).index]?.id ?? null), text, done: false };
              stamp((p) => ({ ...p, asks: [...p.asks, one] }));
            }}
            onAsk={(one, part) => stamp((p) => ({ ...p, asks: part ? p.asks.map((a) => (a.id === one ? { ...a, ...part } : a)) : p.asks.filter((a) => a.id !== one) }))}
            onGo={goTo}
            onClose={close}
          />
        )}
        {toast && (
          <div role="status" className="absolute bottom-3 left-4 z-30 flex h-11 items-center gap-1 rounded-btn bg-ink pr-1 pl-4 text-sm font-semibold text-white">
            <span className="pr-3">{toast.text}</span>
            {toast.back && canUndo && (
              <button
                type="button"
                onClick={() => {
                  undo();
                  setToast(null);
                }}
                className="press rounded-btn px-3 py-2 underline underline-offset-4"
              >
                실행 취소
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center bg-surface px-3 pt-1 whitespace-nowrap">
        <IconButton label={playing ? "멈춤" : "재생"} disabled={!cuts.length} onClick={toggle}>
          <Mark name={playing ? "pause" : "play"} />
        </IconButton>
        <span className="mx-1 text-sm text-body tabular-nums">
          <b className="text-ink">{clock(t)}</b> / {clock(length)}
        </span>
        <IconButton label="실행 취소" disabled={!canUndo || locked} onClick={undo}>
          <Mark name="undo" />
        </IconButton>
        <IconButton label="다시 실행" disabled={!canRedo || locked} onClick={redo}>
          <Mark name="redo" />
        </IconButton>
        {usable && (
          <>
            <div role="group" aria-label={`장면 ${index + 1} 도구`} className="ml-3 flex items-center border-l border-line pl-4">
              <b className="mr-1 text-sm">장면 {index + 1}</b>
              {SCENE.map((s) => (
                <Plain
                  key={s.id}
                  on={tool === s.id}
                  aria-expanded={tool === s.id}
                  onClick={() => {
                    if (tool === s.id) return close();
                    const at = here.index === index ? t : cutStart(edit, index) + Math.min(SHOWN, cut.seconds / 2);
                    if (at !== t) seek(at);
                    if (s.id === "swap") startSwap(live.cuts[index], at);
                    else openOther(s.id);
                  }}
                >
                  {s.label}
                </Plain>
              ))}
            </div>
            <div className="ml-auto flex items-center">
              <IconButton label="장면 앞으로 옮기기" disabled={index === 0} onClick={() => move(-1)}>
                <Icon name="chevronLeft" />
              </IconButton>
              <IconButton label="장면 뒤로 옮기기" disabled={index === cuts.length - 1} onClick={() => move(1)}>
                <Icon name="chevronRight" />
              </IconButton>
              <Plain onClick={remove}>장면 제외</Plain>
              <More
                label="장면 더보기"
                up
                items={[
                  { label: "장면 추가", onClick: addScene, disabled: cuts.length >= MAX_CUTS || !chosen(project).length },
                  { label: "지금 위치에서 장면 나누기", onClick: split, disabled: here.index !== index || splitAt(cuts, t, isVideo) === null },
                  { label: "장면 복제", onClick: () => setCuts((list) => [...list.slice(0, index + 1), { ...list[index], id: crypto.randomUUID() }, ...list.slice(index + 1)]), disabled: cuts.length >= MAX_CUTS },
                ]}
              />
            </div>
          </>
        )}
        <IconButton label={tracks ? "자막 · 소리 줄 접기" : "자막 · 소리 줄 펼치기"} aria-expanded={tracks} className={usable ? "" : "ml-auto"} disabled={!cuts.length} onClick={() => setTracks((v) => !v)}>
          <Mark name="down" className={cn(!tracks && "rotate-180")} />
        </IconButton>
        <IconButton label="크게 보기" onClick={() => void canvas.current?.requestFullscreen().catch(() => undefined)}>
          <Mark name="full" />
        </IconButton>
      </div>
      {cuts.length ? (
        <Film
          project={id}
          edit={edit}
          sources={sources}
          frames={frames}
          open={tracks}
          repeats={repeatsIn(mine, lengthOf).map((r) => r.index)}
          marks={project.asks.flatMap((a) => (a.at !== null && !a.done && (viewing === null ? cuts.some((c) => c.id === a.cut) : a.version === viewing) ? [a.at] : []))}
          locked={locked}
          music={shown.music}
          musicOn={tool === "music"}
          time={t}
          picked={pickedId}
          onPick={pick}
          onText={openText}
          onMusic={() => !locked && openOther("music")}
          onSeek={jump}
          onChange={setCuts}
        />
      ) : (
        <div className="grid h-40 shrink-0 place-items-center bg-surface">
          <Plain className="border border-line" disabled={!chosen(project).length} onClick={addScene}>
            <Icon name="plus" className="h-4 w-4" />
            장면 추가
          </Plain>
        </div>
      )}

      {drafts && (
        <Drafts
          project={project}
          planned={planner.planned}
          drafts={all}
          mine={live.id}
          off={off || swap !== null}
          again={(e) => likeRecent(shapeOf(project.name, e, (one) => sources.find((s) => s.id === one)?.role), planner.recent)}
          changed={planner.changed}
          memoed={planner.memoed}
          onPick={choose}
          onFocus={(focus) => change({ focus }, "focus")}
          onAgain={(wishes: Wish[]) => void planner.again(wishes)}
          onMemo={(text) => void planner.memo(text)}
          onRefs={onRefs}
          onClose={() => setDrafts(false)}
        />
      )}
      <Modal
        open={swap !== null}
        onClose={() => setSwap(null)}
        title="지금 편집을 이 초안으로 바꿀까요?"
        footer={
          <>
            <Plain className="h-11!" onClick={() => setSwap(null)}>
              취소
            </Plain>
            <Go onClick={() => swap && startFrom(swap)}>초안으로 바꾸기</Go>
          </>
        }
      >
        <p className="text-base">사라지는 것: 직접 고친 자막과 장면 · 바꾼 뒤 실행 취소로 복구 가능</p>
      </Modal>
      {job.dialog}
    </div>
  );
}

/** 펼친 도구의 너비 + 여백. 영상은 남은 자리의 가운데에 선다 */
const PANEL = 360;

/** 인스타 앱의 버튼과 글이 덮는 자리 (아래 20% · 오른쪽 120px · 위 250px) */
const Guide = () => (
  <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-print text-xs font-semibold text-white">
    <span className="absolute inset-x-0 top-0 h-[13%] bg-ink/30" />
    <span className="absolute inset-x-0 bottom-0 grid h-[20%] place-items-end justify-center bg-ink/30 pb-2">앱 버튼 자리</span>
    <span className="absolute right-0 bottom-[20%] h-[40%] w-[11.1%] bg-ink/30" />
  </span>
);

/** 구도: 큰 화면을 끌어 옮기고 휠로 확대한다 */
function Drag({ cut, source: s, onFrame }: { cut: Cut; source: Source | undefined; onFrame: (frame: Cut["frame"], key: string) => void }) {
  const from = useRef<{ x: number; y: number; frame: Cut["frame"]; key: string } | null>(null);
  const within = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
  return (
    <div
      aria-hidden
      className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = { x: e.clientX, y: e.clientY, frame: cut.frame, key: `drag-${cut.id}-${e.timeStamp}` };
      }}
      onPointerMove={(e) => {
        const start = from.current;
        if (!start || !s || !e.buttons) return;
        const px = W / e.currentTarget.getBoundingClientRect().width;
        const p = place(start.frame, s.width, s.height);
        // 지금 보이는 가운데에서부터 센다 (끝에 닿아 있으면 값이 더 커도 화면은 그대로이므로)
        const [x, y] = [(W / 2 - p.x) / p.w, (p.top + p.height / 2 - p.y) / p.h];
        onFrame({ ...start.frame, x: within(x - ((e.clientX - start.x) * px) / p.w), y: within(y - ((e.clientY - start.y) * px) / p.h) }, start.key);
      }}
      onPointerUp={() => void (from.current = null)}
      onWheel={(e) => onFrame({ ...cut.frame, zoom: Math.round(Math.min(3, Math.max(1, cut.frame.zoom * (e.deltaY < 0 ? 1.06 : 1 / 1.06))) * 100) / 100 }, `zoom-${cut.id}`)}
    />
  );
}
