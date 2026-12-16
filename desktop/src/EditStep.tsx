import { useCallback, useEffect, useMemo, useState, type PointerEvent, type ReactNode } from "react";
import { medicalAdNote, medicalAdWords, MEDICAL_REVIEW_NOTE } from "@/components/auto-banner/medicalAd";
import { H, W, type ReelMedia } from "@/components/reels/drawReel";
import { Button } from "@/components/ui/Button";
import { missingOf, type Brief } from "@/lib/reels/brief";
import { cutAt, cutStart, type Cut, type EditPlan, type FactKey } from "@/lib/reels/edit";
import { FACT_LABEL, absentFacts, addFacts, oddFigures, oddTexts } from "@/lib/reels/facts";
import { snapToBeats } from "@/lib/reels/planEdits";
import { industryRule } from "@/lib/reels/refs";
import { repeatsIn } from "@/lib/reels/views";
import { BriefPanel } from "./BriefPanel";
import { Tabs, TextButton, clock } from "./fields";
import { CutPanel, MusicPanel, WholePanel } from "./Panels";
import { MAX_CUTS, isVideo, splitAt, type Ask, type Project } from "./project";
import { ReviewPanel } from "./ReviewPanel";
import type { Strips } from "./strip";
import { Timeline, type Picked } from "./Timeline";
import type { Work } from "./useProject";
import { usePlayer } from "./usePlayer";

const TABS = { cut: "장면 편집", whole: "영상 전체", brief: "홍보 정보", review: "검토" } as const;
type Tab = keyof typeof TABS;
const HEIGHT = "promo-timeline-height";
const heightNow = () => Number(localStorage.getItem(HEIGHT)) || Math.min(248, Math.round(window.innerHeight * 0.3));
const fit = (h: number) => Math.round(Math.max(120, Math.min(window.innerHeight - 400, h)));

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

/** 홍보 정보에서 온 자막을 지우거나 손으로 고치면 그 정보는 저절로 다시 넣지 않는다 */
const own = (e: EditPlan, fact: FactKey | undefined): EditPlan => (fact && !e.cuts.some((c) => c.texts.some((x) => x.fact === fact)) ? { ...e, dropped: [...new Set([...(e.dropped ?? []), fact])] } : e);

/** 3단계: 고른 안을 다듬는다. 확인할 것은 왼쪽, 고치는 칸은 오른쪽, 차례와 길이는 아래 */
export function EditStep({ work, edit: live, media, strips, lost, note, fresh, off, viewing, ask, same, onViewing, onBrief, onMusic, onAgain, onKeep }: EditProps) {
  const { project, change, stamp, undo, redo } = work;
  const { brief, sources, versions } = project;
  const old = viewing === null ? null : (versions.find((v) => v.n === viewing) ?? null);
  const edit = old?.edit ?? live;
  const { cuts } = edit;
  const shown = useMemo<Project>(() => (old ? { ...project, accent: old.accent, music: old.music } : project), [project, old]);
  const { canvas, t, length, playing, seek, toggle } = usePlayer({ project: shown, edit, media, off });
  const [picked, setPicked] = useState<Picked>({ kind: "whole" });
  const [tab, setTab] = useState<Tab>("whole");
  const [back, setBack] = useState<{ tab: Tab; picked: Picked } | null>(null);
  const [scale, setScale] = useState(70);
  const [tall, setTall] = useState(heightNow);
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const index = picked.kind === "cut" ? cuts.findIndex((c) => c.id === picked.id) : -1;
  const locked = old !== null;

  const pick = useCallback((p: Picked) => {
    setPicked(p);
    setTab((now) => (p.kind === "whole" ? "whole" : now === "review" ? now : "cut"));
  }, []);
  const setCuts = useCallback((next: (cuts: Cut[]) => Cut[], key = "") => change((p) => (p.edit ? { ...p, edit: { ...p.edit, cuts: next(p.edit.cuts) } } : p), key), [change]);
  const setEdit = (next: (e: EditPlan) => EditPlan, key = "") => change((p) => (p.edit ? { ...p, edit: next(p.edit) } : p), key);
  const say = useCallback((text: string) => setToast({ text, n: performance.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const remove = useCallback(() => {
    if (locked) return;
    if (picked.kind === "cut") {
      setCuts((all) => all.filter((c) => c.id !== picked.id));
      say("장면을 삭제했어요");
    } else if (picked.kind === "music") {
      change({ music: null });
      say("음악을 삭제했어요");
    } else return;
    pick({ kind: "whole" });
  }, [locked, picked, change, setCuts, pick, say]);
  const split = useCallback(() => setCuts((all) => splitAt(all, t, isVideo) ?? all), [setCuts, t]);
  const copy = () =>
    setCuts((all) => {
      const n = all.findIndex((c) => picked.kind === "cut" && c.id === picked.id);
      return n < 0 ? all : [...all.slice(0, n + 1), { ...all[n], id: crypto.randomUUID() }, ...all.slice(n + 1)];
    });
  const editCut = (id: string, part: (c: Cut) => Cut) => (e: EditPlan): EditPlan => ({ ...e, cuts: e.cuts.map((c) => (c.id === id ? part(c) : c)) });
  const dropText = (id: string, i: number) => {
    setEdit((e) => own(editCut(id, (c) => ({ ...c, texts: c.texts.filter((_, n) => n !== i) }))(e), e.cuts.find((c) => c.id === id)?.texts[i]?.fact));
    say("자막을 삭제했어요");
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
      const act = (e.target as HTMLElement).closest("input:not([type=range]), textarea, select, dialog, [role=separator]") ? null : actOf(e);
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
      setTab("review");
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

  const toField = (key: string) => {
    setBack({ tab, picked });
    setTab("brief");
    setTimeout(() => document.getElementById(`brief-${key}`)?.focus(), 50);
  };
  const toCut = (n: number) => {
    setPicked({ kind: "cut", id: cuts[n].id });
    setTab("cut");
    seek(cutStart(edit, n));
  };

  const rule = industryRule(brief.industry);
  const absent = absentFacts(live, brief);
  const oddPost = oddFigures(project.post, brief);
  const repeats = repeatsIn(edit, (id) => sources.find((s) => s.id === id)?.length ?? 0);
  const banned = rule.medical ? medicalAdWords([project.post, ...live.cuts.flatMap((c) => c.texts.map((x) => x.text))].join("\n")) : [];
  const kept = cuts.some((c) => c.volume > 0 && sources.find((s) => s.id === c.source)?.hasSound);
  const sound = shown.music ? (kept ? "찍힌 소리와 음악이 들어가요." : "음악이 들어가요.") : kept ? "찍힌 소리가 들어가요." : "소리 없는 영상 · 음악은 인스타에서 올릴 때";

  const checks: { key: string; text: string; acts?: ReactNode }[] = [];
  const check = (key: string, text: string, acts?: ReactNode) => void checks.push({ key, text, acts });
  if (!old) {
    if (note) check("note", note);
    if (lost.length) check("lost", `작업 폴더에서 파일을 찾지 못했어요: ${lost.join(", ")}`);
    if (banned.length) check("banned", medicalAdNote(banned));
    for (const m of missingOf(brief)) check(`missing-${m.key}`, `빠진 정보: ${m.label}`, <TextButton onClick={() => toField(m.key)}>{m.key === "contact" ? `${brief.goal === "order" ? "주문" : "예약"} 방법 추가` : "적기"}</TextButton>);
    if (absent.length)
      check(
        "absent",
        `영상에 없는 정보: ${absent.map((k) => FACT_LABEL[k]).join(", ")}`,
        <>
          <TextButton onClick={() => setEdit((e) => addFacts(e, brief, absent, sources))}>자막 추가</TextButton>
          <TextButton onClick={() => setEdit((e) => ({ ...e, dropped: [...new Set([...(e.dropped ?? []), ...absent])] }))}>넣지 않기</TextButton>
        </>,
      );
    oddTexts(live, brief).forEach((o, i) => check(`odd-${i}`, `홍보 정보와 다른 자막: ${o.text}`, <TextButton onClick={() => toCut(o.index)}>장면 열기</TextButton>));
    if (oddPost.length) check("post", `인스타 글에 홍보 정보와 다른 값: ${oddPost.join(", ")}`, <TextButton onClick={() => pick({ kind: "whole" })}>글 열기</TextButton>);
    for (const r of repeats) check(`repeat-${r.index}`, `같은 장면 반복: ${r.of + 1}번과 ${r.index + 1}번`, <TextButton onClick={() => toCut(r.index)}>장면 열기</TextButton>);
    if (fresh)
      check(
        "fresh",
        "새 분석 결과가 있어요",
        <>
          <TextButton onClick={onAgain}>편집안 다시 만들기</TextButton>
          <TextButton onClick={onKeep}>지금 편집 유지</TextButton>
        </>,
      );
  }

  const keepHeight = (h: number) => {
    setTall(h);
    localStorage.setItem(HEIGHT, String(h));
  };
  const resize = (e: PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const [from, start] = [e.clientY, fit(tall)];
    el.setPointerCapture(e.pointerId);
    const move = (ev: globalThis.PointerEvent) => keepHeight(fit(start + from - ev.clientY));
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", () => el.removeEventListener("pointermove", move), { once: true });
  };
  const goBack = () => {
    if (back) {
      setTab(back.tab);
      setPicked(back.picked);
    }
    setBack(null);
  };
  const cut = cuts[index];

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1">
        <section className="flex min-w-0 flex-1 bg-subtle">
          {checks.length > 0 && (
            <div className="w-64 shrink-0 overflow-y-auto p-3">
              <h2 className="px-1 text-sm font-bold">확인할 것 {checks.length}</h2>
              <ul className="mt-2 space-y-2">
                {checks.map((c) => (
                  <li key={c.key} className="rounded-btn bg-surface px-3 py-2 text-sm">
                    <p className="break-words">{c.text}</p>
                    {c.acts && <div className="-ml-3 flex flex-wrap">{c.acts}</div>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            {old && (
              <div className="flex shrink-0 items-center gap-2 bg-surface px-4 py-2 text-sm">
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
                    say(`${old.n}차 시안으로 되돌렸어요`);
                  }}
                >
                  이 시안으로 되돌리기
                </Button>
              </div>
            )}
            <div className="relative min-h-0 flex-1">
              <canvas ref={canvas} width={W} height={H} aria-label="릴스 미리 보기" className="absolute inset-3 mx-auto aspect-[9/16] h-[calc(100%-24px)] rounded-print shadow-object" />
            </div>
          </div>
        </section>
        <aside className="flex w-80 shrink-0 flex-col border-l border-line-soft">
          <Tabs
            label="고칠 것"
            tabs={TABS}
            now={tab}
            onPick={(k) => {
              setBack(null);
              setTab(k);
            }}
          />
          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === "brief" && back && (
              <div className="px-5 pt-4">
                <Button variant="secondary" size="sm" block onClick={goBack}>
                  {back.picked.kind === "cut" ? "보던 장면으로 돌아가기" : "편집으로 돌아가기"}
                </Button>
              </div>
            )}
            {tab === "brief" ? (
              <BriefPanel brief={brief} onBrief={onBrief} />
            ) : tab === "review" ? (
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
            ) : old ? (
              <p className="p-5 text-sm text-muted">저장한 시안은 고칠 수 없어요.</p>
            ) : tab === "whole" ? (
              <WholePanel project={project} edit={edit} sound={sound} onAccent={(accent) => change({ accent })} onPost={(post) => change({ post }, "post")} />
            ) : cut ? (
              <CutPanel
                key={cut.id}
                cut={cut}
                index={index}
                edit={edit}
                source={sources.find((s) => s.id === cut.source)}
                sources={sources}
                strips={strips}
                repeat={repeats.find((r) => r.index === index)}
                onChange={(part, key) => setEdit(editCut(cut.id, (c) => ({ ...c, ...part })), key)}
                onDropText={(i) => dropText(cut.id, i)}
                onOwn={(i, text, fact) => setEdit((e) => own(editCut(cut.id, (c) => ({ ...c, texts: c.texts.map((x, n) => (n === i ? { ...x, text, fact: undefined } : x)) }))(e), fact), `text-${cut.id}-${i}`)}
                onSwap={(v) => setEdit(editCut(cut.id, (c) => ({ ...c, source: v.source, from: v.from, again: undefined, reason: `바꾼 장면 · ${v.label}`, volume: sources.find((s) => s.id === v.source)?.hasSound ? c.volume || 1 : 0 })))}
              />
            ) : picked.kind === "music" && project.music ? (
              <MusicPanel music={project.music} onVolume={(volume) => change((p) => (p.music ? { ...p, music: { ...p.music, volume } } : p), "music")} onSnap={() => change((p) => (p.edit && p.music ? { ...p, edit: snapToBeats(p.edit, p.music.beats) } : p))} onDrop={remove} />
            ) : (
              <p className="p-5 text-sm text-muted">고른 장면이 없어요.</p>
            )}
            {rule.medical && !old && tab === "whole" && <p className="px-5 pb-5 text-sm text-muted">{MEDICAL_REVIEW_NOTE}</p>}
          </div>
        </aside>
      </div>
      <div className="flex h-14 shrink-0 items-center gap-2 border-t border-line-soft px-4">
        <Button variant="secondary" size="sm" disabled={locked} onClick={() => void onMusic().then((ok) => ok && pick({ kind: "music" }))}>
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
        <TextButton disabled={locked || splitAt(cuts, t, isVideo) === null} onClick={split}>
          장면 나누기
        </TextButton>
        <TextButton disabled={locked || index < 0 || cuts.length >= MAX_CUTS} onClick={copy}>
          장면 복제
        </TextButton>
        <TextButton disabled={locked || (index < 0 && picked.kind !== "music")} onClick={remove}>
          {picked.kind === "music" ? "음악 삭제" : "장면 삭제"}
        </TextButton>
        <input type="range" aria-label="편집 띠 크기" min={20} max={160} step={5} value={scale} onChange={(e) => setScale(Number(e.target.value))} className="w-24 accent-ink" />
      </div>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="편집 띠 높이"
        aria-valuemin={120}
        aria-valuemax={window.innerHeight - 400}
        aria-valuenow={tall}
        tabIndex={0}
        onPointerDown={resize}
        onKeyDown={(e) => {
          const by = e.key === "ArrowUp" ? 20 : e.key === "ArrowDown" ? -20 : 0;
          if (!by) return;
          e.preventDefault();
          keepHeight(fit(fit(tall) + by));
        }}
        className="group grid h-2 shrink-0 cursor-ns-resize touch-none place-items-center border-t border-line-soft hover:bg-line-soft"
      >
        <span className="h-0.5 w-10 rounded-full bg-line group-hover:bg-ink" />
      </div>
      <div className="shrink-0" style={{ height: fit(tall) }}>
        <Timeline edit={edit} sources={sources} strips={strips} repeats={repeats.map((r) => r.index)} marks={viewing === null ? [] : project.asks.flatMap((a) => (a.version === viewing && a.at !== null && !a.done ? [a.at] : []))} locked={locked} music={shown.music} time={t} scale={scale} picked={picked} onPick={pick} onSeek={seek} onChange={setCuts} />
      </div>
      {toast && (
        <div role="status" className="absolute bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-btn bg-ink py-1 pr-1 pl-4 text-sm font-semibold text-white shadow-float">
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
