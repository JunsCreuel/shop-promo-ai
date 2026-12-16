import { useCallback, useEffect, useMemo, useState, type PointerEvent, type ReactNode } from "react";
import { medicalAdNote, medicalAdWords, MEDICAL_REVIEW_NOTE } from "@/components/auto-banner/medicalAd";
import { H, W, type ReelMedia } from "@/components/reels/drawReel";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { GOALS, missingOf, type Brief } from "@/lib/reels/brief";
import { cutAt, cutStart, type Cut, type EditPlan, type FactKey } from "@/lib/reels/edit";
import { absentFacts, addFacts, factName, oddFigures, oddTexts } from "@/lib/reels/facts";
import { snapToBeats } from "@/lib/reels/planEdits";
import { industryRule } from "@/lib/reels/refs";
import { plainCut } from "@/lib/reels/source";
import { repeatsIn } from "@/lib/reels/views";
import { cn } from "@/lib/utils/cn";
import { BriefPanel } from "./BriefPanel";
import { Heading, LinkRow, TextButton, clock } from "./fields";
import { Mark } from "./icons";
import { MusicPanel, PostPanel } from "./Panels";
import { MAX_CUTS, isVideo, mediaUrl, moveCut, splitAt, type Ask, type Project } from "./project";
import { ReviewPanel } from "./ReviewPanel";
import { SceneFields, SceneRow, SceneThumb, sceneName, type Tool } from "./Scenes";
import type { Strips } from "./strip";
import { Timeline, type Picked } from "./Timeline";
import { IconButton } from "./TopBar";
import type { Work } from "./useProject";
import { usePlayer } from "./usePlayer";

type Panel = "scenes" | "brief" | "music" | "post" | "review";
/** 타임라인: 펼쳤는지와 높이를 기억한다. 창이 낮으면 접고 시작한다 */
const OPEN = "promo-timeline-open";
const HEIGHT = "promo-timeline-height";
const LOW = 760;
const openNow = () => window.innerHeight >= LOW && localStorage.getItem(OPEN) === "1";
const heightNow = () => Number(localStorage.getItem(HEIGHT)) || 232;
const fit = (h: number) => Math.round(Math.max(120, Math.min(window.innerHeight - 440, h)));

type EditProps = {
  work: Work;
  edit: EditPlan;
  media: ReadonlyMap<string, ReelMedia>;
  strips: Strips;
  lost: readonly string[];
  note: string;
  fresh: boolean;
  off: boolean;
  viewing: number | null;
  /** 홍보 건 화면에서 누른 수정 요청 */
  ask: string | null;
  same: (n: number) => boolean;
  onViewing: (n: number | null) => void;
  onBrief: (part: Partial<Brief>, key: string) => void;
  onMusic: () => Promise<boolean>;
  onAgain: () => void;
  onKeep: () => void;
};

/** 예약 정보에서 온 자막을 지우거나 손으로 고치면 그 정보는 저절로 다시 넣지 않는다 */
const own = (e: EditPlan, fact: FactKey | undefined): EditPlan => (fact && !e.cuts.some((c) => c.texts.some((x) => x.fact === fact)) ? { ...e, dropped: [...new Set([...(e.dropped ?? []), fact])] } : e);
/** 자막이 다 떠오른 때부터 보이게 */
const SHOWN = 0.2;

/** 3단계: 왼쪽에서 세로 영상을 보고, 오른쪽에서 고른 장면을 고친다 */
export function EditStep({ work, edit: live, media, strips, lost, note, fresh, off, viewing, ask, same, onViewing, onBrief, onMusic, onAgain, onKeep }: EditProps) {
  const { project, change, stamp, undo, redo } = work;
  const { brief, sources, versions } = project;
  const goal = GOALS[brief.goal];
  const old = viewing === null ? null : (versions.find((v) => v.n === viewing) ?? null);
  const edit = old?.edit ?? live;
  const { cuts } = edit;
  const shown = useMemo<Project>(() => {
    const then = project.versions.find((v) => v.n === viewing);
    return then ? { ...project, accent: then.accent, music: then.music } : project;
  }, [project, viewing]);
  const { canvas, t, length, playing, seek, toggle } = usePlayer({ project: shown, edit, media, off });
  const [picked, setPicked] = useState<Picked>(() => (live.cuts[0] ? { kind: "cut", id: live.cuts[0].id } : { kind: "whole" }));
  const [panel, setPanel] = useState<Panel>("scenes");
  const [tool, setTool] = useState<Tool | null>(null);
  /** 예약 정보를 적고 돌아올 자리 */
  const [back, setBack] = useState<{ picked: Picked; t: number; panel: Panel } | null>(null);
  const [raw, setRaw] = useState(false);
  const [lineOpen, setLineOpen] = useState(openNow);
  const [scale, setScale] = useState(70);
  const [tall, setTall] = useState(heightNow);
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const index = picked.kind === "cut" ? cuts.findIndex((c) => c.id === picked.id) : -1;
  const locked = old !== null;
  const sourceOf = (c: Cut | undefined) => sources.find((s) => s.id === c?.source);

  const pick = useCallback((p: Picked) => {
    setPicked(p);
    setRaw(false);
    if (p.kind !== "whole") setPanel((now) => (p.kind === "music" ? "music" : now === "review" ? now : "scenes"));
  }, []);
  /** 장면을 골라 첫 자막이 보이는 때로 */
  const openScene = (n: number) => {
    const c = cuts[n];
    if (!c) return;
    setPicked({ kind: "cut", id: c.id });
    setPanel("scenes");
    seek(cutStart(edit, n) + Math.min(c.seconds - 0.05, (c.texts[0]?.from ?? 0) + SHOWN));
  };
  const pickedId = picked.kind === "cut" ? picked.id : "";
  useEffect(() => {
    if (panel === "scenes" && pickedId) document.getElementById(`scene-${pickedId}`)?.scrollIntoView({ block: "nearest" });
  }, [panel, pickedId]);

  const setCuts = useCallback((next: (cuts: Cut[]) => Cut[], key = "") => change((p) => (p.edit ? { ...p, edit: { ...p.edit, cuts: next(p.edit.cuts) } } : p), key), [change]);
  const setEdit = (next: (e: EditPlan) => EditPlan, key = "") => change((p) => (p.edit ? { ...p, edit: next(p.edit) } : p), key);
  const say = useCallback((text: string) => setToast({ text, n: performance.now() }), [setToast]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const remove = useCallback(() => {
    if (locked) return;
    if (picked.kind === "cut") {
      const n = live.cuts.findIndex((c) => c.id === picked.id);
      if (n < 0) return;
      setCuts((all) => all.filter((c) => c.id !== picked.id));
      const next = live.cuts[n + 1] ?? live.cuts[n - 1];
      setPicked(next ? { kind: "cut", id: next.id } : { kind: "whole" });
      say(`장면 ${n + 1} 삭제됨`);
    } else if (picked.kind === "music") {
      change({ music: null });
      setPicked({ kind: "whole" });
      setPanel("scenes");
      say("음악 삭제됨");
    }
  }, [locked, picked, live, change, setCuts, say]);
  const split = useCallback(() => setCuts((all) => splitAt(all, t, isVideo) ?? all), [setCuts, t]);
  const copy = () =>
    setCuts((all) => {
      const n = all.findIndex((c) => picked.kind === "cut" && c.id === picked.id);
      return n < 0 ? all : [...all.slice(0, n + 1), { ...all[n], id: crypto.randomUUID() }, ...all.slice(n + 1)];
    });
  /** 아직 쓰지 않은 자료부터 맨 뒤에 장면으로 */
  const addScene = () => {
    const s = sources.find((o) => !live.cuts.some((c) => c.source === o.id)) ?? sources[0];
    if (!s) return;
    const one = plainCut(s);
    setCuts((all) => [...all, one]);
    setPicked({ kind: "cut", id: one.id });
    seek(length + SHOWN);
  };
  const editCut = (id: string, part: (c: Cut) => Cut) => (e: EditPlan): EditPlan => ({ ...e, cuts: e.cuts.map((c) => (c.id === id ? part(c) : c)) });
  const dropText = (id: string, i: number) => {
    setEdit((e) => own(editCut(id, (c) => ({ ...c, texts: c.texts.filter((_, n) => n !== i) }))(e), e.cuts.find((c) => c.id === id)?.texts[i]?.fact));
    say("자막 삭제됨");
  };

  useEffect(() => {
    if (off) return;
    const actOf = (e: KeyboardEvent): (() => void) | null => {
      const key = e.key.toLowerCase();
      if (e.ctrlKey) return locked ? null : key === "z" ? (e.shiftKey ? redo : undo) : key === "y" ? redo : null;
      const acts: Record<string, () => void> = { " ": toggle, arrowleft: () => seek(t - 0.1), arrowright: () => seek(t + 0.1), ...(locked ? {} : { s: split, delete: remove, backspace: remove }) };
      return acts[key] ?? null;
    };
    const onKey = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      // 글을 치는 중(한글 조합 포함)이거나 키보드로 버튼을 고른 때는 영상 단축키를 쓰지 않는다
      if (e.isComposing || at.closest("input:not([type=range]), textarea, select, dialog, [role=separator], [role=menu]")) return;
      if (e.key === " " && at.closest("button, summary, [role=button]") && at.matches(":focus-visible")) return;
      const act = actOf(e);
      if (!act) return;
      e.preventDefault();
      act();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [off, locked, undo, redo, toggle, split, remove, seek, t]);

  /** 요청에 적힌 장면을 지금 편집에서 연다. 그 장면이 없어졌으면 그때 시안으로 */
  const goTo = useCallback(
    (a: Ask) => {
      setPanel("review");
      if (a.at === null) return;
      const then = versions.find((v) => v.n === a.version)?.edit;
      const n = live.cuts.findIndex((c) => c.id === a.cut);
      if (n >= 0 && then) {
        onViewing(null);
        const before = then.cuts.findIndex((c) => c.id === a.cut);
        seek(cutStart(live, n) + Math.min(live.cuts[n].seconds - 0.05, Math.max(0, a.at - cutStart(then, before))));
        setPicked({ kind: "cut", id: live.cuts[n].id });
      } else {
        onViewing(a.version);
        seek(a.at);
      }
    },
    [versions, live, onViewing, seek],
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

  /** 예약 정보 칸을 열고, 다 적으면 보던 장면으로 돌아온다 */
  const openBrief = (key: string) => {
    setBack({ picked, t, panel: panel === "brief" ? "scenes" : panel });
    setPanel("brief");
    setTimeout(() => document.getElementById(`brief-${key}`)?.focus(), 50);
  };
  const closePanel = () => {
    setPanel(back?.panel === "review" ? "review" : "scenes");
    if (back) {
      setPicked(back.picked);
      seek(back.t);
      const id = back.picked.kind === "cut" ? back.picked.id : "";
      setTimeout(() => document.getElementById(`scene-${id}`)?.focus(), 50);
    } else if (picked.kind === "music" && cuts[0]) setPicked({ kind: "cut", id: cuts[0].id });
    setBack(null);
  };

  const rule = industryRule(brief.industry);
  const missing = missingOf(brief);
  const absent = absentFacts(live, brief);
  const odd = oddTexts(live, brief);
  const oddPost = oddFigures(project.post, brief);
  const repeats = repeatsIn(edit, (id) => sources.find((s) => s.id === id)?.length ?? 0);
  const banned = rule.medical ? medicalAdWords([project.post, ...live.cuts.flatMap((c) => c.texts.map((x) => x.text))].join("\n")) : [];
  const kept = cuts.some((c) => c.volume > 0 && sourceOf(c)?.hasSound);
  const open = project.asks.filter((a) => !a.done).length;

  const keepHeight = (h: number) => {
    setTall(h);
    localStorage.setItem(HEIGHT, String(h));
  };
  const showLine = (on: boolean) => {
    setLineOpen(on);
    localStorage.setItem(OPEN, on ? "1" : "0");
  };
  const resize = (e: PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const [from, start] = [e.clientY, fit(tall)];
    el.setPointerCapture(e.pointerId);
    const move = (ev: globalThis.PointerEvent) => keepHeight(fit(start + from - ev.clientY));
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", () => el.removeEventListener("pointermove", move), { once: true });
  };
  const cut = cuts[index];
  const source = sourceOf(cut);
  const names = cuts.map((c, n) => sceneName(c, n, cuts.length, sourceOf(c), goal.word));

  /** 장면 줄 안에서 바로 할 일 */
  const notesOf = (n: number): ReactNode => {
    if (old) return null;
    const last = n === cuts.length - 1;
    const again = repeats.find((r) => r.index === n);
    const wrong = odd.filter((o) => o.index === n);
    if (!(last && (missing.length || absent.length)) && !again && !wrong.length) return null;
    return (
      <>
        {again && <p className="font-semibold text-danger">{again.of + 1}번과 겹침</p>}
        {wrong.map((o) => (
          <p key={o.text} className="break-keep text-danger">
            {goal.info}와 다른 값: {o.text}
          </p>
        ))}
        {last &&
          missing.map((m) => (
            <button key={m.key} type="button" onClick={() => openBrief(m.key)} className="press flex min-h-8 items-center gap-1 font-semibold text-brand-700 hover:text-brand-800">
              {m.label} 추가
              <Icon name="chevronRight" className="h-4 w-4" />
            </button>
          ))}
        {last && absent.length > 0 && (
          <div>
            <p className="break-keep text-danger">영상에 없는 정보: {absent.map((k) => factName(k, brief)).join(", ")}</p>
            <div className="-ml-3 flex">
              <TextButton onClick={() => setEdit((e) => addFacts(e, brief, absent, sources))}>빠진 자막 추가</TextButton>
              <TextButton onClick={() => setEdit((e) => ({ ...e, dropped: [...new Set([...(e.dropped ?? []), ...absent])] }))}>넣지 않기</TextButton>
            </div>
          </div>
        )}
      </>
    );
  };
  const titles: Record<Exclude<Panel, "scenes">, string> = { brief: goal.info, music: "음악", post: "인스타 글", review: "시안과 수정 요청" };

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1">
        <section aria-label="미리 보기" className="flex min-w-0 flex-1 flex-col bg-subtle">
          {old && (
            <div className="flex shrink-0 items-center gap-2 border-b border-line-soft bg-surface px-4 py-2 text-sm">
              <span className="font-semibold">{old.n}차 시안 보는 중</span>
              <Button variant="secondary" size="sm" className="ml-auto" onClick={() => onViewing(null)}>
                지금 편집으로
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  change({ edit: old.edit, accent: old.accent, music: old.music });
                  onViewing(null);
                  say(`${old.n}차 시안으로 되돌림`);
                }}
              >
                이 시안으로 되돌리기
              </Button>
            </div>
          )}
          <div className="relative min-h-0 flex-1">
            <Button variant="ghost" size="sm" aria-pressed={raw} disabled={!source} className={cn("absolute top-3 left-3 z-10", raw && "bg-line-soft! text-ink!")} onClick={() => setRaw((v) => !v)}>
              <Icon name="image" className="h-4 w-4" />
              {raw ? "편집 화면 보기" : "원본 보기"}
            </Button>
            <canvas ref={canvas} width={W} height={H} aria-label="릴스 미리 보기" className={cn("absolute inset-x-0 top-4 mx-auto aspect-[9/16] h-[calc(100%-24px)] rounded-print shadow-object", raw && "invisible")} />
            {raw && source && (
              <div className="absolute inset-x-6 top-16 bottom-2 grid place-items-center">
                {source.kind === "photo" ? <img src={mediaUrl(project.id, source.id)} alt={source.shows || source.name} className="max-h-full max-w-full rounded-card object-contain" /> : <video key={source.id} src={`${mediaUrl(project.id, source.id)}#t=${cut?.from ?? 0}`} controls className="max-h-full max-w-full rounded-card" />}
              </div>
            )}
          </div>
          <div className="mx-auto flex h-16 w-full max-w-3xl shrink-0 items-center gap-3 px-4">
            <IconButton label={playing ? "멈춤" : "재생"} disabled={!cuts.length} onClick={toggle}>
              <Mark name={playing ? "pause" : "play"} />
            </IconButton>
            <input type="range" aria-label="재생 위치" aria-valuetext={`${clock(t)} / ${clock(length)}`} min={0} max={length} step={0.05} value={t} onChange={(e) => seek(Number(e.target.value))} className="min-w-16 flex-1 accent-brand-500" />
            <span className="text-sm whitespace-nowrap text-body tabular-nums">
              {clock(t)} / {clock(length)}
            </span>
            <IconButton label="크게 보기" onClick={() => void canvas.current?.requestFullscreen().catch(() => undefined)}>
              <Mark name="full" />
            </IconButton>
            <IconButton label={lineOpen ? "타임라인 접기" : "타임라인 펼치기"} pressed={lineOpen} onClick={() => showLine(!lineOpen)}>
              <Mark name={lineOpen ? "down" : "strip"} />
            </IconButton>
          </div>
          <ul aria-label="장면 축소본" className="flex shrink-0 gap-2 overflow-x-auto px-4 pb-3 @min-[1200px]:hidden">
            {cuts.map((c, n) => (
              <li key={c.id} className="shrink-0">
                <button type="button" aria-label={`${n + 1}번 장면 보기`} onClick={() => openScene(n)} className={cn("press block overflow-hidden rounded-btn border-2", c.id === pickedId ? "border-brand-500" : "border-transparent")}>
                  <SceneThumb cut={c} source={sourceOf(c)} strips={strips} project={project.id} className="block h-12 w-16" />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-l border-line-soft p-4 @min-[1200px]:w-96 @min-[1200px]:p-6">
          {panel === "scenes" ? (
            <>
              <Heading
                count={cuts.length}
                aside={
                  <Button variant="ghost" size="sm" onClick={() => openBrief("goal")}>
                    <Mark name="sliders" className="h-4 w-4" />
                    {goal.info}
                  </Button>
                }
              >
                장면 편집
              </Heading>
              {note && <Alert>{note}</Alert>}
              {lost.length > 0 && <Alert>작업 폴더에서 파일을 찾지 못했어요: {lost.join(", ")}</Alert>}
              {!old && banned.length > 0 && <Alert>{medicalAdNote(banned)}</Alert>}
              {!old && fresh && (
                <div role="status" className="mt-3 flex flex-wrap items-center rounded-btn bg-subtle p-1 text-sm">
                  <TextButton onClick={onAgain}>새 분석 결과 보기</TextButton>
                  <TextButton onClick={onKeep}>지금 편집 유지</TextButton>
                </div>
              )}
              <ol aria-label="장면" className="-ml-3 mt-2">
                {cuts.map((c, n) => (
                  <SceneRow key={c.id} project={project.id} cut={c} index={n} name={names[n]} open={c.id === pickedId} source={sourceOf(c)} strips={strips} notes={notesOf(n)} onOpen={() => openScene(n)}>
                    {old ? (
                      <p className="text-sm text-muted">보기 전용 시안</p>
                    ) : (
                      <SceneFields
                        project={project.id}
                        cut={c}
                        index={n}
                        edit={edit}
                        source={sourceOf(c)}
                        sources={sources}
                        strips={strips}
                        repeat={repeats.find((r) => r.index === n)}
                        tool={tool}
                        onTool={(k) => {
                          setTool(k);
                          if (k === "time") showLine(true);
                        }}
                        canSplit={cutAt(edit, t).index === n && splitAt(cuts, t, isVideo) !== null}
                        canCopy={cuts.length < MAX_CUTS}
                        onChange={(part, key) => setEdit(editCut(c.id, (o) => ({ ...o, ...part })), key)}
                        onDropText={(i) => dropText(c.id, i)}
                        onOwn={(i, text, fact) => setEdit((e) => own(editCut(c.id, (o) => ({ ...o, texts: o.texts.map((x, k) => (k === i ? { ...x, text, fact: undefined } : x)) }))(e), fact), `text-${c.id}-${i}`)}
                        onSwap={(v) => setEdit(editCut(c.id, (o) => ({ ...o, source: v.source, from: v.from, again: undefined, reason: `교체한 장면 · ${v.label}`, volume: sources.find((s) => s.id === v.source)?.hasSound ? o.volume || 1 : 0 })))}
                        onMove={(by) => setCuts((all) => moveCut(all, n, by < 0 ? n - 1 : n + 2))}
                        onSplit={split}
                        onCopy={copy}
                        onRemove={remove}
                      />
                    )}
                  </SceneRow>
                ))}
              </ol>
              {!cuts.length && <p className="py-4 text-sm text-muted">장면 없음</p>}
              {!old && sources.length > 0 && cuts.length < MAX_CUTS && (
                <div className="-ml-3 py-2">
                  <TextButton onClick={addScene}>
                    <Icon name="plus" className="h-4 w-4" />
                    장면 추가
                  </TextButton>
                </div>
              )}
              <div className="mt-auto pt-4">
                {shown.music ? (
                  <LinkRow icon={<Mark name="music" />} label="음악" state={shown.music.name} disabled={locked} onClick={() => pick({ kind: "music" })} />
                ) : (
                  <LinkRow icon={<Mark name="music" />} label="음악 추가" state={kept ? "촬영 소리만 있음" : "소리 없음"} add disabled={locked} onClick={() => void onMusic().then((ok) => ok && pick({ kind: "music" }))} />
                )}
                <LinkRow icon={<Icon name="message" />} label="인스타 글" state={oddPost.length ? "다른 값 확인" : undefined} warn onClick={() => setPanel("post")} />
                <LinkRow icon={<Icon name="check" />} label="시안과 수정 요청" state={open ? `요청 ${open}건` : versions.length ? `${versions.length}차까지 저장` : undefined} warn={open > 0} onClick={() => setPanel("review")} />
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 flex min-h-10 items-center gap-1">
                <IconButton label="장면 편집으로" onClick={closePanel}>
                  <Icon name="chevronLeft" />
                </IconButton>
                <h2 className="font-display text-xl font-bold">{titles[panel]}</h2>
                {panel === "brief" && (
                  <Button variant="secondary" size="sm" className="ml-auto" onClick={closePanel}>
                    입력 완료
                  </Button>
                )}
              </div>
              {panel === "brief" ? (
                <div onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && e.target instanceof HTMLInputElement && closePanel()}>
                  <BriefPanel brief={brief} onBrief={onBrief} />
                </div>
              ) : panel === "review" ? (
                <ReviewPanel
                  project={project}
                  viewing={viewing}
                  same={(n) => viewing === n || (viewing === null && same(n))}
                  time={t}
                  onView={onViewing}
                  onOk={(n, ok) => stamp((p) => ({ ...p, versions: p.versions.map((v) => (v.n === n ? { ...v, ok: ok ? new Date().toISOString() : undefined } : v)) }))}
                  onAdd={(version, at, text) => {
                    const one: Ask = { id: crypto.randomUUID(), version, at, cut: at === null ? null : (cuts[cutAt(edit, at).index]?.id ?? null), text, done: false };
                    stamp((p) => ({ ...p, asks: [...p.asks, one] }));
                  }}
                  onAsk={(id, part) => stamp((p) => ({ ...p, asks: part ? p.asks.map((a) => (a.id === id ? { ...a, ...part } : a)) : p.asks.filter((a) => a.id !== id) }))}
                  onGo={goTo}
                />
              ) : panel === "post" ? (
                <PostPanel project={project} odd={oddPost} note={rule.medical ? MEDICAL_REVIEW_NOTE : undefined} onAccent={(accent) => change({ accent })} onPost={(post) => change({ post }, "post")} />
              ) : (
                project.music && <MusicPanel music={project.music} sound={kept ? "영상 소리: 촬영 소리 + 음악" : "영상 소리: 음악"} onVolume={(volume) => change((p) => (p.music ? { ...p, music: { ...p.music, volume } } : p), "music")} onSnap={() => change((p) => (p.edit && p.music ? { ...p, edit: snapToBeats(p.edit, p.music.beats) } : p))} onDrop={remove} />
              )}
            </>
          )}
        </aside>
      </div>
      {lineOpen && (
        <section aria-label="타임라인" className="shrink-0">
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="타임라인 높이"
            aria-valuemin={120}
            aria-valuemax={window.innerHeight - 440}
            aria-valuenow={tall}
            tabIndex={0}
            onPointerDown={resize}
            onKeyDown={(e) => {
              const by = e.key === "ArrowUp" ? 20 : e.key === "ArrowDown" ? -20 : 0;
              if (!by) return;
              e.preventDefault();
              keepHeight(fit(fit(tall) + by));
            }}
            className="group grid h-2 cursor-ns-resize touch-none place-items-center border-t border-line-soft hover:bg-line-soft"
          >
            <span className="h-0.5 w-10 rounded-full bg-line group-hover:bg-ink" />
          </div>
          <div className="relative" style={{ height: fit(tall) }}>
            <Timeline edit={edit} sources={sources} strips={strips} repeats={repeats.map((r) => r.index)} marks={viewing === null ? [] : project.asks.flatMap((a) => (a.version === viewing && a.at !== null && !a.done ? [a.at] : []))} locked={locked} music={shown.music} time={t} scale={scale} picked={picked} onPick={pick} onSeek={seek} onChange={setCuts} />
            <label className="absolute right-4 bottom-3 z-40 flex items-center gap-2 rounded-btn bg-surface px-3 py-1 text-sm text-body">
              눈금
              <input type="range" aria-label="타임라인 눈금 크기" min={20} max={160} step={5} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="w-24 accent-brand-500" />
            </label>
          </div>
        </section>
      )}
      {toast && (
        <div role="status" className="absolute bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-btn bg-ink py-1 pr-1 pl-4 text-sm font-semibold text-white shadow-float">
          {toast.text}
          <button
            type="button"
            onClick={() => {
              undo();
              setToast(null);
            }}
            className="press rounded-btn px-3 py-2 underline"
          >
            실행 취소
          </button>
        </div>
      )}
    </div>
  );
}

const Alert = ({ children }: { children: ReactNode }) => (
  <Notice tone="danger" className="mt-3">
    {children}
  </Notice>
);
