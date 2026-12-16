import { useRef, type PointerEvent } from "react";
import { FPS, onFrame } from "@/lib/reels/edit";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { evenly, useFrames, type Frames } from "./frames";

type Range = { from: number; to: number; label?: string; mine?: boolean };
type ScrubProps = { label: string; source: Source; frames: Frames; /** 끌어서 바꾸는 시각 */ at: number; onAt: (at: number) => void; /** 쓰고 있는 구간들 */ ranges?: readonly Range[]; /** 원본에서 재생 중인 시각 (at 과 따로 움직일 때) */ playing?: number | null; className?: string };
/** 원본 영상 한 편을 훑는 띠. 누르거나 끌거나 화살표로 */
export function Scrub({ label, source: s, frames, at, onAt, ranges = [], playing, className }: ScrubProps) {
  const box = useRef<HTMLDivElement>(null);
  const spots = evenly(s);
  const get = useFrames(frames, spots);
  const where = (v: number) => `${Math.min(1, Math.max(0, v / s.length)) * 100}%`;
  const jump = (e: PointerEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (r) onAt(onFrame(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * s.length));
  };
  return (
    <div
      ref={box}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={s.length}
      aria-valuenow={at}
      aria-valuetext={`${at.toFixed(1)}초`}
      tabIndex={0}
      onKeyDown={(e) => {
        const by = e.key === "ArrowLeft" ? -1 / FPS : e.key === "ArrowRight" ? 1 / FPS : 0;
        if (!by) return;
        e.preventDefault();
        e.stopPropagation();
        onAt(onFrame(Math.min(s.length, Math.max(0, at + by * (e.shiftKey ? 10 : 1)))));
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        jump(e);
      }}
      onPointerMove={(e) => e.buttons > 0 && jump(e)}
      className={cn("relative flex h-14 min-w-0 cursor-ew-resize touch-none overflow-hidden rounded-print bg-line select-none", className)}
    >
      {spots.map((spot) => {
        const f = get(spot);
        return f && f !== "failed" ? <img key={spot.at} src={f.src} alt="" draggable={false} className="h-full min-w-0 flex-1 object-cover" /> : <span key={spot.at} className="flex-1" />;
      })}
      {ranges.map((r, i) => (
        <span key={i} className={cn("pointer-events-none absolute inset-y-0 border-2 pl-0.5 text-xs font-bold text-white", r.mine ? "z-10 border-brand-500" : "border-white bg-ink/40")} style={{ left: where(r.from), width: where(Math.max(0.1, r.to - r.from)) }}>
          {r.label}
        </span>
      ))}
      {playing !== null && <span className="pointer-events-none absolute inset-y-0 z-20 w-[3px] -translate-x-1/2 bg-brand-500" style={{ left: where(playing ?? at) }} />}
    </div>
  );
}
