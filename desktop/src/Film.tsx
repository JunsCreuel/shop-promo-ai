import { useEffect, useRef, useState, type PointerEvent as Press } from "react";
import { cutStart, editSeconds, sourceAt, type Cut, type EditPlan } from "@/lib/reels/edit";
import { Icon } from "@/components/ui/Icon";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { useFrames, type Frames } from "./frames";
import { clock as exact } from "./fields";
import { Mark } from "./icons";
import { Pic } from "./Pic";
import { clampSeconds, mediaUrl, moveCut, trimStart, type Music } from "./project";
import { Wave, useWaves } from "./waves";

const PAD = 16;
const NEAR = 4;
/** 장면 하나를 알아볼 수 있는 가장 좁은 폭 */
const LEAST = 44;
const TALL = 76;
/** 완성 화면과 같은 9:16 한 칸 */
const TILE = (TALL * 9) / 16;
const SOUND = 24;
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

type FilmProps = { project: string; edit: EditPlan; sources: readonly Source[]; frames: Frames; /** 자막 · 소리 줄까지 펼침 */ open: boolean; /** 앞 장면과 겹친 장면 */ repeats: readonly number[]; /** 수정 요청이 달린 때 */ marks: readonly number[]; locked: boolean; music: Music | null; musicOn: boolean; time: number; picked: string; onPick: (id: string) => void; onText: (id: string, n: number) => void; onMusic: () => void; onSeek: (t: number) => void; onChange: (next: (cuts: Cut[]) => Cut[], key: string) => void };

/** 실제 장면이 이어진 띠. 영상 전체가 창 너비에 다 들어오고, 장면이 아주 많을 때만 옆으로 넘긴다 */
export function Film({ project, edit, sources, frames, open, repeats, marks, locked, music, musicOn, time, picked, onPick, onText, onMusic, onSeek, onChange }: FilmProps) {
  const { cuts } = edit;
  const length = editSeconds(edit);
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(1000);
  /** 끄는 동안은 눈금을 붙잡아 둔다 (길이가 바뀔 때마다 띠가 늘었다 줄지 않게) */
  const [held, setHeld] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ id: string; from: number; dx: number; to: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setWide(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const shortest = Math.min(...cuts.map((c) => c.seconds), 100);
  const scale = held ?? Math.max((wide - PAD * 2) / Math.max(length, 1), Math.min(LEAST / shortest, 140));
  const startOf = (n: number) => cutStart(edit, n);
  const sourceOf = (c: Cut) => sources.find((s) => s.id === c.source);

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
  /** 누르고 있는 동안 따라간다. 창 밖으로 나가도 끊기지 않게 잡아 둔다 */
  function follow(e: Press<HTMLElement>, move: (dx: number, ev: PointerEvent) => void, end?: (dx: number) => void) {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    const from = e.clientX;
    el.setPointerCapture(e.pointerId);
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
    const start = startOf(from);
    onPick(cut.id);
    const inside = time >= start && time < start + cut.seconds;
    if (locked) return void (inside || onSeek(start));
    const placeFor = (dx: number) => {
      const mid = start + cut.seconds / 2 + dx / scale;
      let to = 0;
      cuts.forEach((c, n) => {
        if (n !== from && mid > startOf(n) + c.seconds / 2) to = n + 1;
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
        if (to !== from) onChange((all) => moveCut(all, from, to), "");
      },
    );
  }
  function trim(e: Press<HTMLElement>, cut: Cut, side: "start" | "end") {
    if (locked) return;
    e.stopPropagation();
    onPick(cut.id);
    const long = sourceOf(cut)?.length ?? 0;
    const key = `trim-${cut.id}-${side}-${e.timeStamp}`;
    follow(e, (dx) => {
      const next = side === "end" ? { ...cut, seconds: clampSeconds(cut, cut.seconds + dx / scale, long) } : trimStart(cut, dx / scale, long);
      onChange((all) => all.map((c) => (c.id === cut.id ? next : c)), key);
    });
  }
  const rows = open ? Math.min(2, Math.max(0, ...cuts.map((c) => c.texts.filter((x) => x.text.trim()).length))) : 0;
  const heard = cuts.some((c) => sourceOf(c)?.hasSound);
  const waves = useWaves([...new Set(cuts.flatMap((c) => (sourceOf(c)?.hasSound ? [mediaUrl(project, c.source)] : []))), ...(music ? [mediaUrl(project, music.file)] : [])]);
  const soundTop = TALL + 30 + rows * 22;
  const musicTop = soundTop + (open && heard ? SOUND + 2 : 0);
  // 보이는 칸부터: 화면 밖의 칸은 넘겨서 보일 때 뽑는다
  const [seen, setSeen] = useState({ from: 0, to: 3000 });
  const tiles = cuts.map((cut, n) => {
    const s = sourceOf(cut);
    if (s?.kind !== "video") return [];
    const left = PAD + startOf(n) * scale;
    const count = Math.max(1, Math.ceil((cut.seconds * scale) / TILE));
    return Array.from({ length: count }, (_, i) => {
      const [a, b] = [(i * TILE) / scale, Math.min(cut.seconds, ((i + 1) * TILE) / scale)];
      return { source: s.id, at: sourceAt(cut.from, (a + b) / 2, s.length), near: left + a * scale < seen.to && left + b * scale > seen.from };
    });
  });
  const get = useFrames(frames, tiles.flat().filter((x) => x.near));
  const broken = tiles.flat().some((x) => get(x) === "failed");
  const step = [1, 2, 5, 10].find((s) => s * scale >= 56) ?? 20;

  return (
    <div ref={box} aria-label="타임라인" role="group" onScroll={(e) => setSeen({ from: e.currentTarget.scrollLeft - 200, to: e.currentTarget.scrollLeft + e.currentTarget.clientWidth + 200 })} className="relative shrink-0 overflow-x-auto overflow-y-hidden bg-surface select-none">
      <div className="relative" style={{ width: Math.max(wide, length * scale + PAD * 2), height: musicTop + (open && music ? SOUND + 4 : 4) }}>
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
          const [left, w] = [PAD + startOf(n) * scale, cut.seconds * scale];
          const moving = drag?.id === cut.id;
          const on = cut.id === picked;
          return (
            <div key={cut.id}>
              <div
                role="button"
                tabIndex={0}
                data-scene={cut.id}
                aria-label={`장면 ${n + 1}, ${s?.shows || (s?.kind === "video" ? "영상" : "사진")}, ${cut.seconds}초${repeats.includes(n) ? ", 앞 장면과 겹침" : ""}`}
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
                  if (by && e.altKey) return void (locked || onChange((all) => moveCut(all, n, by < 0 ? n - 1 : n + 2), ""));
                  onPick(to.id);
                  onSeek(startOf(n + by) + Math.min(0.25, to.seconds / 2));
                  if (by) document.querySelector<HTMLElement>(`[data-scene="${to.id}"]`)?.focus();
                }}
                className={cn("absolute top-6 flex cursor-grab overflow-hidden rounded-print bg-ink", s?.kind === "photo" && "bg-line-soft!", on ? "z-10 ring-3 ring-brand-500" : "ring-1 ring-surface", moving && "z-20 cursor-grabbing opacity-80 shadow-float")}
                style={{ left, width: Math.max(2, w - 1), height: TALL, transform: moving ? `translateX(${drag.dx}px)` : undefined }}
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
                  {w > 72 && <span className="font-normal"> · {cut.seconds}초</span>}
                </span>
                {repeats.includes(n) && <span className="absolute top-1 left-1.5 rounded-print bg-surface px-1 text-xs font-semibold whitespace-nowrap text-danger">겹침</span>}
                {on && !locked && (["start", "end"] as const).map((side) => <span key={side} title="끌어서 길이 조절" onPointerDown={(e) => trim(e, cut, side)} className={cn("absolute inset-y-0 w-2.5 cursor-ew-resize bg-brand-500", side === "start" ? "left-0" : "right-0")} />)}
              </div>
              {open && s?.hasSound && (
                <span className={cn("pointer-events-none absolute overflow-hidden rounded-print", on ? "bg-brand-100 text-ink" : "bg-line-soft text-body")} style={{ left, top: soundTop, width: Math.max(2, w - 2), height: SOUND }}>
                  {cut.volume > 0 ? <Wave wave={waves.get(mediaUrl(project, s.id))} from={cut.from} seconds={cut.seconds} volume={cut.volume} className="h-full w-full" /> : <span className="block truncate px-1.5 text-xs leading-6 text-muted">소리 끔</span>}
                </span>
              )}
              {cut.texts.map((x, i) =>
                x.text.trim() && open && i < 2 ? (
                  <button key={i} type="button" tabIndex={-1} aria-label={`장면 ${n + 1} 자막 ${x.text}`} onClick={() => onText(cut.id, i)} className={cn("absolute h-5 truncate rounded-print px-1.5 text-left text-xs", on ? "bg-brand-100 text-ink" : "bg-line-soft text-body")} style={{ top: 106 + i * 22, left: left + x.from * scale, width: Math.max(10, ((x.to ?? cut.seconds) - x.from) * scale - 2) }}>
                    {x.text}
                  </button>
                ) : null,
              )}
            </div>
          );
        })}
        {drag && drag.to !== drag.from && <span className="pointer-events-none absolute top-5 z-30 w-1 rounded-full bg-brand-500" style={{ left: PAD + startOf(drag.to) * scale - 2, height: TALL + 8 }} />}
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
  );
}
