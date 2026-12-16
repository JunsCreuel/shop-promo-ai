import { useEffect, useRef, useState, type PointerEvent as Press } from "react";
import { cutStart, editSeconds, type Cut, type EditPlan } from "@/lib/reels/edit";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { clampSeconds, moveCut, trimStart, type Music } from "./project";
import { frameAt, type Strips } from "./strip";

export type Picked = { kind: "cut"; id: string } | { kind: "whole" } | { kind: "music" };

const PAD = 16;
const NEAR = 4;
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

type Drag = { id: string; from: number; dx: number; to: number };

type TimelineProps = { edit: EditPlan; sources: readonly Source[]; strips: Strips; repeats: readonly number[]; marks: readonly number[]; locked: boolean; music: Music | null; time: number; scale: number; picked: Picked; onPick: (p: Picked) => void; onSeek: (t: number) => void; onChange: (next: (cuts: Cut[]) => Cut[], key: string) => void };

/** 아래 편집 띠: 끌어서 차례 바꾸기 · 양 끝을 끌어 길이 바꾸기 · 눈금을 눌러 그 시각 보기 */
export function Timeline({ edit, sources, strips, repeats, marks: asks, locked, music, time, scale, picked, onPick, onSeek, onChange }: TimelineProps) {
  const { cuts } = edit;
  const length = editSeconds(edit);
  const startOf = (n: number) => cutStart(edit, n);
  const sourceOf = (c: Cut) => sources.find((s) => s.id === c.source);
  const scroller = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const width = length * scale + PAD * 2 + 120;

  // 재생 바늘이 화면 밖으로 나가면 따라간다
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const x = PAD + time * scale;
    if (x > el.scrollLeft + el.clientWidth - 60 || x < el.scrollLeft) el.scrollLeft = Math.max(0, x - 120);
  }, [time, scale]);

  const timeAt = (clientX: number) => {
    const el = scroller.current;
    if (!el) return 0;
    return Math.min(length - 0.01, Math.max(0, (clientX - el.getBoundingClientRect().left + el.scrollLeft - PAD) / scale));
  };

  /** 누르고 있는 동안 따라간다. 창 밖으로 나가도 끊기지 않게 잡아 둔다 */
  function follow(e: Press<HTMLElement>, move: (dx: number, ev: PointerEvent) => void, end?: (dx: number) => void) {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    const from = e.clientX;
    el.setPointerCapture(e.pointerId);
    const onMove = (ev: PointerEvent) => move(ev.clientX - from, ev);
    const onEnd = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onEnd);
      el.removeEventListener("pointercancel", onEnd);
      end?.(ev.type === "pointercancel" ? 0 : ev.clientX - from);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onEnd);
    el.addEventListener("pointercancel", onEnd);
  }

  const scrub = (e: Press<HTMLElement>) => {
    onSeek(timeAt(e.clientX));
    follow(e, (_dx, ev) => onSeek(timeAt(ev.clientX)));
  };

  function grab(e: Press<HTMLElement>, cut: Cut, from: number) {
    onPick({ kind: "cut", id: cut.id });
    const start = startOf(from);
    if (locked) return onSeek(start);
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
        if (Math.abs(dx) > NEAR) {
          if (to !== from) onChange((all) => moveCut(all, from, to), "");
        } else if (time < start || time >= start + cut.seconds) onSeek(start);
      },
    );
  }

  function trim(e: Press<HTMLElement>, cut: Cut, side: "start" | "end") {
    if (locked) return;
    e.stopPropagation();
    onPick({ kind: "cut", id: cut.id });
    const long = sourceOf(cut)?.length ?? 0;
    const key = `trim-${cut.id}-${side}-${e.timeStamp}`;
    follow(e, (dx) => {
      const next = side === "end" ? { ...cut, seconds: clampSeconds(cut, cut.seconds + dx / scale, long) } : trimStart(cut, dx / scale, long);
      onChange((all) => all.map((c) => (c.id === cut.id ? next : c)), key);
    });
  }

  const step = scale >= 70 ? 1 : scale >= 30 ? 2 : 5;
  const marks = Array.from({ length: Math.floor(length / step) + 1 }, (_, i) => i * step);
  const on = (p: Picked) => p.kind === picked.kind && (p.kind !== "cut" || (picked.kind === "cut" && p.id === picked.id));

  return (
    <div ref={scroller} className="relative h-full overflow-auto bg-subtle select-none">
      <div className="relative h-full min-h-[232px]" style={{ width }}>
        <div className="absolute inset-x-0 top-0 h-7 cursor-pointer border-b border-line-soft bg-surface" onPointerDown={scrub} role="slider" aria-label="재생 위치" aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(time)} tabIndex={-1}>
          {marks.map((m) => (
            <span key={m} className="pointer-events-none absolute top-1 border-l border-line pl-1 text-xs text-muted tabular-nums" style={{ left: PAD + m * scale }}>
              {clock(m)}
            </span>
          ))}
        </div>

        {asks.map((at, i) => (
          <span key={`ask-${at}-${i}`} title="수정 요청" className="pointer-events-none absolute top-5 z-10 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-brand-500" style={{ left: PAD + at * scale }} />
        ))}
        {cuts.map((cut, n) => {
          const left = PAD + startOf(n) * scale;
          const w = cut.seconds * scale;
          const moving = drag?.id === cut.id;
          const chosen = on({ kind: "cut", id: cut.id });
          const texts = cut.texts.filter((x) => x.text.trim());
          return (
            <div key={cut.id}>
              <div
                role="button"
                tabIndex={0}
                aria-label={`타임라인 장면 ${n + 1}, ${cut.seconds}초${repeats.includes(n) ? ", 앞 장면과 겹침" : ""}`}
                aria-pressed={chosen}
                title={cut.reason}
                onPointerDown={(e) => grab(e, cut, n)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  onPick({ kind: "cut", id: cut.id });
                }}
                className={cn("absolute top-9 h-20 cursor-grab overflow-hidden rounded-btn border-2 bg-ink", chosen ? "border-brand-500" : "border-surface", moving && "z-20 cursor-grabbing opacity-80 shadow-float")}
                style={{ left, width: w, transform: moving ? `translateX(${drag.dx}px)` : undefined, backgroundImage: `url(${frameAt(strips, sourceOf(cut), cut.from + cut.seconds / 2)})`, backgroundSize: "auto 100%", backgroundRepeat: "repeat-x" }}
              >
                <span className="absolute bottom-1 left-2.5 rounded-print bg-ink/80 px-1.5 text-xs font-semibold text-white tabular-nums">{cut.seconds}초</span>
                {repeats.includes(n) && <span className="absolute top-1 left-2.5 rounded-print bg-surface px-1.5 text-xs font-semibold whitespace-nowrap text-danger">겹침</span>}
                {(["start", "end"] as const).map((side) => (
                  <span key={side} onPointerDown={(e) => trim(e, cut, side)} className={cn("absolute inset-y-0 w-2 cursor-ew-resize", side === "start" ? "left-0" : "right-0", chosen ? "bg-brand-500" : "hover:bg-surface/70")} />
                ))}
              </div>
              {texts.slice(0, 3).map((x, i) => (
                <button key={i} type="button" onClick={() => onPick({ kind: "cut", id: cut.id })} className={cn("absolute h-6 truncate rounded-btn border bg-surface px-2 text-left text-xs", chosen ? "border-brand-500" : "border-line")} style={{ top: 122 + i * 26, left: left + x.from * scale + 1, width: Math.max(8, ((x.to ?? cut.seconds) - x.from) * scale - 2) }}>
                  {x.text}
                </button>
              ))}
            </div>
          );
        })}

        {drag && drag.to !== drag.from && <span className="pointer-events-none absolute top-[30px] z-30 h-[92px] w-1 rounded-full bg-brand-500" style={{ left: PAD + startOf(drag.to) * scale - 2 }} />}

        {music && cuts.length > 0 && (
          <button type="button" onClick={() => onPick({ kind: "music" })} className={cn("absolute top-[202px] h-6 truncate rounded-btn border bg-brand-50 px-3 text-left text-xs text-ink", on({ kind: "music" }) ? "border-brand-500" : "border-brand-100")} style={{ left: PAD, width: length * scale }}>
            ♪ {music.name}
          </button>
        )}

        {cuts.length > 0 && (
          <span className="pointer-events-none absolute inset-y-0 z-40 w-0.5 bg-ink" style={{ left: PAD + time * scale - 1 }}>
            <span className="absolute top-0 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-ink" />
          </span>
        )}
      </div>
    </div>
  );
}
