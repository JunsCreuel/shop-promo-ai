import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as Press, type ReactNode } from "react";
import { LANES, cutStart, editSeconds, onFrame, sec, sourceAt, type Cut, type EditPlan, type Lane, type Over, type Sound } from "@/lib/reels/edit";
import { captionsOf, moveCut, placeCaption, placeItem, setOver, setSound, startOf, trimCut, type Caption, type Fit, type Side } from "@/lib/reels/lanes";
import { Icon } from "@/components/ui/Icon";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { useFrames, type Frames } from "./frames";
import { clock as exact } from "./fields";
import { Mark } from "./icons";
import { Pic } from "./Pic";
import { mediaUrl, type Music } from "./project";
import { Wave, useWaves } from "./waves";

const PAD = 16;
const NEAR = 4;
/** 장면 하나를 알아볼 수 있는 가장 좁은 폭 */
const LEAST = 44;
const TALL = 76;
/** 완성 화면과 같은 9:16 한 칸 */
const TILE = (TALL * 9) / 16;
const SOUND = 24;
/** 덮는 화면 한 줄 */
const OVER = 30;
/** 줄 이름과 잠금이 있는 왼쪽 칸 */
const SIDE = 96;
const TEXT_ROWS = 3;
/** 이만큼 가까우면 장면 경계 · 재생 위치에 붙는다 (px) */
const NEAR_EDGE = 6;
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** 타임라인에서 고른 것: 장면 자막이면 c-장면-번호 */
export type Item = { lane: "text" | "over" | "sound"; id: string };
type FilmProps = {
  project: string;
  edit: EditPlan;
  sources: readonly Source[];
  frames: Frames;
  /** 자막 · 소리 줄까지 펼침 */
  open: boolean;
  /** 앞 장면과 겹친 장면 */
  repeats: readonly number[];
  /** 수정 요청이 달린 때 */
  marks: readonly number[];
  /** 저장한 시안을 보는 중 */
  locked: boolean;
  fit: Fit;
  onFit: (f: Fit) => void;
  music: Music | null;
  musicOn: boolean;
  time: number;
  picked: string;
  /** 고른 자막 · 덮는 화면 · 소리 */
  item: Item | null;
  onPick: (id: string) => void;
  onItem: (item: Item) => void;
  onText: (id: string, n: number) => void;
  onMusic: () => void;
  onSeek: (t: number) => void;
  onEdit: (next: (e: EditPlan) => EditPlan, key: string) => void;
  onLock: (lane: Lane) => void;
};

/** 겹치지 않게 줄을 나눈다 (가장 많은 줄 수까지) */
function rowsOf<T extends { start: number; end: number }>(all: readonly T[], most: number): (T & { row: number })[] {
  const ends: number[] = [];
  return [...all]
    .sort((a, b) => a.start - b.start)
    .map((x) => {
      let row = ends.findIndex((e) => e <= x.start + 1e-3);
      if (row < 0) row = ends.length < most ? ends.length : most - 1;
      ends[row] = Math.max(ends[row] ?? 0, x.end);
      return { ...x, row };
    });
}

/** 실제 장면이 이어진 띠와 그 위아래 줄. 영상 전체가 창 너비에 다 들어오고, 장면이 아주 많을 때만 옆으로 넘긴다 */
export function Film({ project, edit, sources, frames, open, repeats, marks, locked, fit, onFit, music, musicOn, time, picked, item, onPick, onItem, onText, onMusic, onSeek, onEdit, onLock }: FilmProps) {
  const { cuts } = edit;
  const length = editSeconds(edit);
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(1000);
  /** 끄는 동안은 눈금을 붙잡아 둔다 (길이가 바뀔 때마다 띠가 늘었다 줄지 않게) */
  const [held, setHeld] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ id: string; from: number; dx: number; to: number } | null>(null);
  /** 끄는 동안 손잡이 옆에 보일 시각이나 더 안 되는 까닭 */
  const [note, setNote] = useState<{ at: number; text: string; bad?: boolean } | null>(null);
  const isHeld = (lane: Lane) => locked || Boolean(edit.locks?.includes(lane));
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setWide(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const shortest = Math.min(...cuts.map((c) => c.seconds), 100);
  const scale = held ?? Math.max((wide - PAD * 2) / Math.max(length, 1), Math.min(LEAST / shortest, 140));
  const beginOf = (n: number) => cutStart(edit, n);
  const sourceOf = (c: { source: string }) => sources.find((s) => s.id === c.source);
  const lengthOf = (one: string) => sources.find((s) => s.id === one)?.length ?? 0;

  useEffect(() => {
    const el = box.current;
    if (!el || held !== null) return;
    const x = PAD + time * scale;
    if (x > el.scrollLeft + el.clientWidth - 40 || x < el.scrollLeft) el.scrollLeft = Math.max(0, x - 120);
  }, [time, scale, held]);

  const timeAt = (clientX: number) => {
    const el = box.current;
    return el ? Math.min(length - 0.01, Math.max(0, (clientX - el.getBoundingClientRect().left + el.scrollLeft - PAD) / scale)) : 0;
  };
  /** 누르고 있는 동안 따라간다. 끄는 사이 조각이 다른 줄로 옮겨 가도 끊기지 않게 창에서 듣는다 */
  function follow(e: Press<HTMLElement>, move: (dx: number, ev: PointerEvent) => void, end?: (dx: number) => void) {
    if (e.button !== 0) return;
    const el = window;
    const from = e.clientX;
    setHeld(scale);
    const onMove = (ev: PointerEvent) => move(ev.clientX - from, ev);
    const onEnd = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onEnd);
      el.removeEventListener("pointercancel", onEnd);
      setHeld(null);
      end?.(ev.type === "pointercancel" ? 0 : ev.clientX - from);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onEnd);
    el.addEventListener("pointercancel", onEnd);
  }
  function grab(e: Press<HTMLElement>, cut: Cut, from: number) {
    const start = beginOf(from);
    onPick(cut.id);
    const inside = time >= start && time < start + cut.seconds;
    if (isHeld("film")) return void (inside || onSeek(start));
    const placeFor = (dx: number) => {
      const mid = start + cut.seconds / 2 + dx / scale;
      let to = 0;
      cuts.forEach((c, n) => {
        if (n !== from && mid > beginOf(n) + c.seconds / 2) to = n + 1;
      });
      return to === from + 1 ? from : to;
    };
    follow(
      e,
      (dx) => Math.abs(dx) > NEAR && setDrag({ id: cut.id, from, dx, to: placeFor(dx) }),
      (dx) => {
        setDrag(null);
        const to = placeFor(dx);
        if (Math.abs(dx) <= NEAR) return void (inside || onSeek(start + Math.min(0.25, cut.seconds / 2)));
        if (to !== from) onEdit((x) => ({ ...x, cuts: moveCut(x.cuts, from, to) }), "");
      },
    );
  }
  function trim(e: Press<HTMLElement>, cut: Cut, side: Side) {
    if (isHeld("film")) return;
    e.stopPropagation();
    onPick(cut.id);
    const base = edit;
    const key = `trim-${cut.id}-${side}-${e.timeStamp}`;
    follow(
      e,
      (dx) => {
        const next = trimCut(base, cut.id, side, dx / scale, fit, lengthOf);
        const n = next.edit.cuts.findIndex((c) => c.id === cut.id);
        const c = next.edit.cuts[n];
        setNote({ at: cutStart(next.edit, n) + (side === "end" ? c.seconds : 0), text: next.short ?? `${sec(c.seconds)}초`, bad: next.short !== null });
        onEdit(() => next.edit, key);
      },
      () => setNote(null),
    );
  }
  /** 장면 경계 · 재생 위치 · 영상의 처음과 끝에 붙인다 */
  const edges = [0, length, onFrame(time), ...cuts.map((_, n) => cutStart(edit, n))];
  const snap = (t: number) => {
    const near = [...edges].sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
    return Math.abs(near - t) * scale < NEAR_EDGE ? near : onFrame(t);
  };
  /** 자막 · 덮는 화면 · 소리 조각을 끌기. place 는 새 시작과 끝으로 고친 편집을 준다 */
  function slide(e: Press<HTMLElement>, lane: Lane, span: { start: number; end: number }, side: Side | "all", place: (base: EditPlan, start: number, end: number) => EditPlan, key: string, done: (last: EditPlan | null) => void) {
    e.stopPropagation();
    if (isHeld(lane)) return void done(null);
    const base = edit;
    let last: EditPlan | null = null;
    follow(
      e,
      (dx) => {
        if (!last && Math.abs(dx) <= NEAR) return;
        const by = dx / scale;
        let [start, end] = [span.start, span.end];
        if (side === "start") start = Math.min(end - 2 / 30, Math.max(0, snap(start + by)));
        else if (side === "end") end = Math.max(start + 2 / 30, snap(end + by));
        else {
          const [a, b] = [snap(start + by), snap(end + by)];
          // 시작과 끝 가운데 더 가까이 붙은 쪽을 따른다
          const at = Math.max(0, Math.abs(b - end - by) < Math.abs(a - start - by) ? b - (end - start) : a);
          [start, end] = [at, at + span.end - span.start];
        }
        setNote({ at: side === "end" ? end : start, text: `${sec(start)}~${sec(end)}초` });
        const next = place(base, start, end);
        last = next;
        onEdit(() => next, `${key}-${e.timeStamp}`);
      },
      () => {
        setNote(null);
        done(last);
      },
    );
  }
  /** 화살표 키: 한 프레임씩, Shift 와 함께면 열 프레임씩 */
  const nudge = (e: KeyboardEvent<HTMLElement>, lane: Lane, span: { start: number; end: number }, place: (base: EditPlan, start: number, end: number) => EditPlan, key: string) => {
    const by = ((e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0) * (e.shiftKey ? 10 : 1)) / 30;
    if (!by || isHeld(lane)) return;
    e.preventDefault();
    e.stopPropagation();
    if (span.start + by > -1e-6) onEdit((x) => place(x, span.start + by, span.end + by), key);
  };

  const captions = rowsOf(captionsOf(edit).filter((c) => c.text.text.trim()), TEXT_ROWS);
  const rows = open ? Math.max(0, ...captions.map((c) => c.row + 1)) : 0;
  const overs = open ? (edit.overs ?? []) : [];
  const heard = cuts.some((c) => c.volume > 0 && sourceOf(c)?.hasSound);
  const sounds = rowsOf((edit.sounds ?? []).map((x) => ({ x, start: startOf(edit, x), end: startOf(edit, x) + x.seconds })), 2);
  const soundRows = open ? (heard ? 1 : 0) + Math.max(0, ...sounds.map((s) => s.row + 1)) : 0;
  const waves = useWaves([...new Set([...cuts, ...(edit.sounds ?? [])].flatMap((c) => (sourceOf(c)?.hasSound || !sourceOf(c) ? [mediaUrl(project, c.source)] : []))), ...(music ? [mediaUrl(project, music.file)] : [])]);
  const filmTop = 24 + (overs.length ? OVER + 4 : 0);
  const textTop = filmTop + TALL + 6;
  const soundTop = textTop + rows * 22;
  const musicTop = soundTop + soundRows * (SOUND + 2);
  const tall = musicTop + (open && music ? SOUND + 4 : 4);
  // 보이는 칸부터: 화면 밖의 칸은 넘겨서 보일 때 뽑는다
  const [seen, setSeen] = useState({ from: 0, to: 3000 });
  const tiles = cuts.map((cut, n) => {
    const s = sourceOf(cut);
    if (s?.kind !== "video") return [];
    const left = PAD + beginOf(n) * scale;
    const count = Math.max(1, Math.ceil((cut.seconds * scale) / TILE));
    return Array.from({ length: count }, (_, i) => {
      const [a, b] = [(i * TILE) / scale, Math.min(cut.seconds, ((i + 1) * TILE) / scale)];
      return { source: s.id, at: sourceAt(cut.from, (a + b) / 2, s.length), near: left + a * scale < seen.to && left + b * scale > seen.from };
    });
  });
  const overTiles = overs.map((o) => {
    const s = sourceOf(o);
    const count = s?.kind === "video" ? Math.max(1, Math.min(40, Math.ceil((o.seconds * scale) / ((OVER * 9) / 16)))) : 0;
    return Array.from({ length: count }, (_, i) => ({ source: o.source, at: sourceAt(o.from, ((i + 0.5) / count) * o.seconds, s?.length ?? 0) }));
  });
  const get = useFrames(frames, [...tiles.flat().filter((x) => x.near), ...overTiles.flat()]);
  const broken = [...tiles, ...overTiles].flat().some((x) => get(x) === "failed");
  const step = [1, 2, 5, 10].find((s) => s * scale >= 56) ?? 20;

  return (
    <div className="flex shrink-0 bg-surface">
      <div className="relative shrink-0 border-r border-line-soft text-xs" style={{ width: SIDE, height: tall }}>
        <button type="button" disabled={locked} aria-label={`길이를 바꿀 때: ${FITS[fit]}`} title="길이를 바꿀 때" onClick={() => onFit(fit === "push" ? "keep" : "push")} className="press absolute inset-x-1 top-0 h-6 truncate rounded-btn text-left pl-2 font-semibold hover:bg-subtle">
          {FITS[fit]}
        </button>
        {overs.length > 0 && <LaneName lane="over" top={24} height={OVER} on={isHeld("over")} off={locked} onLock={onLock} />}
        <LaneName lane="film" top={filmTop} height={TALL} on={isHeld("film")} off={locked} onLock={onLock} />
        {rows > 0 && <LaneName lane="text" top={textTop} height={22} on={isHeld("text")} off={locked} onLock={onLock} />}
        {soundRows > 0 && <LaneName lane="sound" top={soundTop} height={SOUND} on={isHeld("sound")} off={locked} onLock={onLock} />}
        {open && music && <LaneName lane="music" top={musicTop} height={SOUND} on={isHeld("music")} off={locked} onLock={onLock} />}
      </div>
      <div ref={box} aria-label="타임라인" role="group" onScroll={(e) => setSeen({ from: e.currentTarget.scrollLeft - 200, to: e.currentTarget.scrollLeft + e.currentTarget.clientWidth + 200 })} className="relative min-w-0 flex-1 overflow-x-auto overflow-y-hidden select-none">
        <div className="relative" style={{ width: Math.max(wide, length * scale + PAD * 2), height: tall }}>
          <div
            className="absolute inset-x-0 top-0 h-6 cursor-pointer"
            onPointerDown={(e) => {
              onSeek(timeAt(e.clientX));
              follow(e, (_dx, ev) => onSeek(timeAt(ev.clientX)));
            }}
          >
            {Array.from({ length: Math.floor(length / step) + 1 }, (_, i) => i * step).filter((m) => (length - m) * scale > 64).map((m) => (
              <span key={m} className="pointer-events-none absolute top-1 text-xs text-muted tabular-nums" style={{ left: PAD + m * scale }}>
                {clock(m)}
              </span>
            ))}
            {cuts.length > 0 && (
              <span data-end className="pointer-events-none absolute top-1 -translate-x-full text-xs font-semibold whitespace-nowrap text-ink tabular-nums" style={{ left: PAD + length * scale }}>
                {exact(length)}
              </span>
            )}
          </div>
          {marks.map((at, i) => (
            <span key={`${at}-${i}`} title="수정 요청" className="pointer-events-none absolute top-1.5 z-10 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-surface bg-danger" style={{ left: PAD + at * scale }} />
          ))}
          {cuts.map((cut, n) => {
            const s = sourceOf(cut);
            const [left, w] = [PAD + beginOf(n) * scale, cut.seconds * scale];
            const moving = drag?.id === cut.id;
            const on = cut.id === picked;
            return (
              <div key={cut.id}>
                <div
                  role="button"
                  tabIndex={0}
                  data-scene={cut.id}
                  aria-label={`장면 ${n + 1}, ${s?.shows || (s?.kind === "video" ? "영상" : "사진")}, ${sec(cut.seconds)}초${repeats.includes(n) ? ", 앞 장면과 겹침" : ""}`}
                  aria-pressed={on}
                  onPointerDown={(e) => grab(e, cut, n)}
                  onKeyDown={(e) => {
                    const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
                    if (e.key !== "Enter" && e.key !== " " && !by) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const to = by ? cuts[n + by] : cut;
                    if (!to) return;
                    // Alt 와 함께면 차례를 바꾼다
                    if (by && e.altKey) return void (isHeld("film") || onEdit((x) => ({ ...x, cuts: moveCut(x.cuts, n, by < 0 ? n - 1 : n + 2) }), ""));
                    onPick(to.id);
                    onSeek(beginOf(n + by) + Math.min(0.25, to.seconds / 2));
                    if (by) document.querySelector<HTMLElement>(`[data-scene="${to.id}"]`)?.focus();
                  }}
                  className={cn("absolute flex cursor-grab overflow-hidden rounded-print bg-ink", s?.kind === "photo" && "bg-line-soft!", on ? "z-10 ring-3 ring-brand-500" : "ring-1 ring-surface", moving && "z-20 cursor-grabbing opacity-80 shadow-float")}
                  style={{ left, top: filmTop, width: Math.max(2, w - 1), height: TALL, transform: moving ? `translateX(${drag.dx}px)` : undefined }}
                >
                  {s?.kind === "photo" ? (
                    <>
                      <Pic project={project} source={s} view={cut.frame} frame={null} className="h-full" />
                      {w > 110 && (
                        <span className="flex min-w-0 flex-1 items-center gap-1 pl-3 text-xs text-muted">
                          <Icon name="image" className="h-4 w-4" />
                          사진
                        </span>
                      )}
                    </>
                  ) : (
                    tiles[n].map((x, i) => <Pic key={i} project={project} source={s} view={cut.frame} frame={get(x)} className="h-full" />)
                  )}
                  <span className="absolute bottom-1 left-1.5 rounded-print bg-ink/75 px-1 text-xs font-semibold whitespace-nowrap text-white tabular-nums">
                    {n + 1}
                    {w > 72 && <span className="font-normal"> · {sec(cut.seconds)}초</span>}
                  </span>
                  {repeats.includes(n) && <span className="absolute top-1 left-1.5 rounded-print bg-surface px-1 text-xs font-semibold whitespace-nowrap text-danger">겹침</span>}
                  {cut.again && <span className="absolute top-1 left-1.5 rounded-print bg-surface px-1 text-xs font-semibold whitespace-nowrap">반복 유지</span>}
                  {on && !isHeld("film") && (["start", "end"] as const).map((side) => <span key={side} title="끌어서 길이 조절" onPointerDown={(e) => trim(e, cut, side)} className={cn("absolute inset-y-0 w-2.5 cursor-ew-resize bg-brand-500", side === "start" ? "left-0" : "right-0")} />)}
                </div>
                {open && heard && s?.hasSound && cut.volume > 0 && (
                  <span className={cn("pointer-events-none absolute overflow-hidden rounded-print", on ? "bg-brand-100 text-ink" : "bg-line-soft text-body")} style={{ left, top: soundTop, width: Math.max(2, w - 2), height: SOUND }}>
                    <Wave wave={waves.get(mediaUrl(project, s.id))} from={cut.from} seconds={cut.seconds} volume={cut.volume} className="h-full w-full" />
                  </span>
                )}
              </div>
            );
          })}
          {overs.map((o, k) => {
            const span = { start: startOf(edit, o), end: startOf(edit, o) + o.seconds };
            const s = sourceOf(o);
            const place = (b: EditPlan, start: number, end: number, side: Side | "all" = "all") => setOver(b, o.id, placeItem<Over>(b, b.overs?.find((x) => x.id === o.id) ?? o, start, end, side, lengthOf));
            return (
              <Bar key={o.id} label={`덮는 화면 ${s?.shows || s?.name || ""}, ${sec(span.start)}~${sec(span.end)}초`} on={item?.id === o.id} held={isHeld("over")} tied={o.tie !== undefined} left={PAD + span.start * scale} width={o.seconds * scale} top={24} height={OVER} className="bg-ink" onKeyDown={(e) => nudge(e, "over", span, place, `nudge-${o.id}`)} onGrab={(e, side) => slide(e, "over", span, side, (b, start, end) => place(b, start, end, side), o.id, () => onItem({ lane: "over", id: o.id }))}>
                <span className="pointer-events-none flex h-full">{s?.kind === "photo" ? <Pic project={project} source={s} view={o.frame} frame={null} className="h-full" /> : overTiles[k].map((x, i) => <Pic key={i} project={project} source={s} view={o.frame} frame={get(x)} className="h-full" />)}</span>
              </Bar>
            );
          })}
          {open &&
            captions.map((c) => {
              const id = c.line ?? `c-${c.cut}-${c.n}`;
              const fresh = `line-${c.cut}-${c.n}-${cuts.length}-${edit.lines?.length ?? 0}`;
              const place = (b: EditPlan, start: number, end: number) => placeCaption(b, captionsOf(b).find((x) => (c.line ? x.line === c.line : x.cut === c.cut && x.n === c.n && x.line === null)) ?? c, start, end, fresh);
              const pick = (last: EditPlan | null) => (c.line ? onItem({ lane: "text", id: c.line }) : last?.lines?.some((x) => x.id === fresh) ? onItem({ lane: "text", id: fresh }) : onText(c.cut, c.n));
              return (
                <Bar key={id} label={c.line ? `자막 ${c.text.text}, ${sec(c.start)}~${sec(c.end)}초` : `장면 ${cuts.findIndex((x) => x.id === c.cut) + 1} 자막 ${c.text.text}`} on={item?.id === id} held={isHeld("text")} tied={c.line === null} left={PAD + c.start * scale} width={(c.end - c.start) * scale} top={textTop + c.row * 22} height={20} className={c.line ? "bg-brand-100" : "bg-line-soft text-body"} onKeyDown={(e) => nudge(e, "text", c, place, `nudge-${id}`)} onGrab={(e, side) => slide(e, "text", c, side, place, id, pick)}>
                  <span className="block truncate px-1.5 text-xs leading-5">{c.text.text}</span>
                </Bar>
              );
            })}
          {open &&
            sounds.map(({ x, start, end, row }) => {
              const s = sourceOf(x);
              const place = (b: EditPlan, from: number, to: number, side: Side | "all" = "all") => setSound(b, x.id, placeItem<Sound>(b, b.sounds?.find((o) => o.id === x.id) ?? x, from, to, side, lengthOf));
              const span = { start, end };
              return (
                <Bar key={x.id} label={`소리 ${x.name ?? s?.shows ?? s?.name ?? ""}, ${sec(start)}~${sec(end)}초`} on={item?.id === x.id} held={isHeld("sound")} tied={x.tie !== undefined} left={PAD + start * scale} width={x.seconds * scale} top={soundTop + ((heard ? 1 : 0) + row) * (SOUND + 2)} height={SOUND} className="bg-brand-100" onKeyDown={(e) => nudge(e, "sound", span, place, `nudge-${x.id}`)} onGrab={(e, side) => slide(e, "sound", span, side, (b, from, to) => place(b, from, to, side), x.id, () => onItem({ lane: "sound", id: x.id }))}>
                  <Wave wave={waves.get(mediaUrl(project, x.source))} from={x.from} seconds={x.seconds} volume={x.volume} className="pointer-events-none h-full w-full" />
                </Bar>
              );
            })}
          {note && (
            <span role="status" className={cn("pointer-events-none absolute z-50 -translate-x-1/2 rounded-print px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white", note.bad ? "bg-danger" : "bg-ink")} style={{ left: Math.max(90, Math.min(PAD + note.at * scale, Math.max(wide, length * scale + PAD * 2) - 90)), top: 2 }}>
              {note.text}
            </span>
          )}
          {drag && drag.to !== drag.from && <span className="pointer-events-none absolute z-30 w-1 rounded-full bg-brand-500" style={{ top: filmTop - 4, left: PAD + beginOf(drag.to) * scale - 2, height: TALL + 8 }} />}
          {open && music && cuts.length > 0 && (
            <button type="button" aria-pressed={musicOn} aria-label={`음악 ${music.name}`} onClick={onMusic} className={cn("absolute overflow-hidden rounded-print text-left text-xs", musicOn ? "bg-brand-100" : "bg-subtle text-body")} style={{ left: PAD, top: musicTop, width: length * scale, height: SOUND }}>
              <Wave wave={waves.get(mediaUrl(project, music.file))} from={0} seconds={length} volume={music.volume} loop className="absolute inset-0 h-full w-full opacity-40" />
              <span className="relative flex h-full items-center gap-1 truncate px-1.5">
                <Mark name="music" className="h-3.5 w-3.5" />
                {music.volume > 0 ? music.name : `${music.name} · 소리 끔`}
              </span>
            </button>
          )}
          {cuts.length > 0 && <span className="pointer-events-none absolute top-0 bottom-0 z-40 w-0.5 bg-brand-500 before:absolute before:top-0 before:left-1/2 before:h-3 before:w-3 before:-translate-x-1/2 before:rounded-full before:bg-brand-500" style={{ left: PAD + time * scale - 1 }} />}
        </div>
        {broken && (
          <button type="button" onClick={frames.retry} className="press sticky left-4 z-50 mb-1 rounded-btn bg-ink px-3 py-1.5 text-sm font-semibold text-white">
            장면 그림 다시 읽기
          </button>
        )}
      </div>
    </div>
  );
}

export const FITS: Record<Fit, string> = { push: "뒤 장면 밀기", keep: "전체 길이 유지" };

/** 줄 이름과 잠금 */
function LaneName({ lane, top, height, on, off, onLock }: { lane: Lane; top: number; height: number; on: boolean; off: boolean; onLock: (lane: Lane) => void }) {
  return (
    <div className="absolute inset-x-0 flex items-center justify-between pl-3" style={{ top, height }}>
      <span className="truncate text-body">{LANES[lane]}</span>
      <button type="button" aria-pressed={on} disabled={off} aria-label={`${LANES[lane]} 줄 잠금`} title={on ? "잠금 해제" : "잠금"} onClick={() => onLock(lane)} className={cn("press mr-1 grid h-6 w-7 place-items-center rounded-btn hover:bg-subtle", on ? "text-ink" : "text-faint hover:text-ink")}>
        <Mark name={on ? "lock" : "unlock"} className="h-4 w-4" />
      </button>
    </div>
  );
}

type BarProps = { label: string; on: boolean; held: boolean; /** 장면에 연결됨 (왼쪽에 고리) */ tied: boolean; left: number; width: number; top: number; height: number; className: string; onGrab: (e: Press<HTMLElement>, side: Side | "all") => void; onKeyDown: (e: KeyboardEvent<HTMLElement>) => void; children: ReactNode };
/** 줄 위의 조각 하나. 가운데를 끌면 옮기고 양끝을 끌면 길이가 바뀐다 */
function Bar({ label, on, held, tied, left, width, top, height, className, onGrab, onKeyDown, children }: BarProps) {
  return (
    <div role="button" tabIndex={0} data-bar aria-label={label} aria-pressed={on} title={tied ? "장면에 연결됨" : "시각 고정"} onPointerDown={(e) => onGrab(e, "all")} onKeyDown={onKeyDown} className={cn("absolute overflow-hidden rounded-print", held ? "cursor-pointer" : "cursor-grab", on && "z-10 ring-2 ring-brand-500", tied && "border-l-2 border-ink/50", className)} style={{ left, width: Math.max(8, width - 2), top, height }}>
      {children}
      {!held && width > 24 && (["start", "end"] as const).map((side) => <span key={side} data-side={side} onPointerDown={(e) => onGrab(e, side)} className={cn("absolute inset-y-0 w-2 cursor-ew-resize", on && "bg-brand-500", side === "start" ? "left-0" : "right-0")} />)}
    </div>
  );
}
