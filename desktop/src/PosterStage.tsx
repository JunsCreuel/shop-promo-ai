import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { Still } from "@/components/poster/drawPoster";
import { partLabel } from "@/lib/poster/checks";
import { bledArea, dragPhoto, type Laid, type PartBox } from "@/lib/poster/layout";
import { K, UNIT, isLocked, partOf, type OutId, type PartId, type PartLook, type PhotoLook, type Poster } from "@/lib/poster/poster";
import type { Brief } from "@/lib/reels/brief";
import type { Box } from "@/lib/reels/edit";
import { cn } from "@/lib/utils/cn";
import { PosterCanvas, bleedOf } from "./PosterView";

export type Picked = PartId | "photo" | null;
/** 화살표 한 번에 옮기는 거리 (포스터 폭 = 1) */
export const STEP = 0.005;
const FAR = 0.025;
const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** 이만큼 움직여야 끈 것으로 본다 (px) */
const SLIP = 4;

type Drag<T> = { x: number; y: number; moved: boolean; key: string; from: T };
/** 끌기 하나. 시작한 때의 값(from)과 움직인 거리를 준다. key 는 한 번 끄는 동안 같다 */
function useDrag<T>(onDrag: (from: T, dx: number, dy: number, key: string, e: PointerEvent) => void) {
  const now = useRef<Drag<T> | null>(null);
  const stop = () => void (now.current = null);
  return {
    start: (e: PointerEvent, from: T) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      now.current = { x: e.clientX, y: e.clientY, moved: false, key: crypto.randomUUID(), from };
    },
    on: {
      onPointerMove: (e: PointerEvent) => {
        const d = now.current;
        if (!d) return;
        const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
        d.moved ||= Math.hypot(dx, dy) >= SLIP;
        if (d.moved) onDrag(d.from, dx, dy, d.key, e);
      },
      onPointerUp: stop,
      onPointerCancel: stop,
    },
  };
}

type StageProps = {
  poster: Poster;
  out: OutId;
  laid: Laid;
  still: Still | null;
  /** 문구가 하나도 없을 때 흐리게 보일 자리 */
  stand: Laid | null;
  brief: Brief;
  picked: Picked;
  onPick: (p: Picked) => void;
  onPart: (id: PartId, part: Partial<PartLook>, key: string) => void;
  onPhoto: (photo: PhotoLook, key: string) => void;
};
const pct = (v: number, all: number) => `${(v / all) * 100}%`;

/** 포스터 전체. 누르면 고르고, 끌면 옮기고, 모서리를 끌면 글자 크기가 바뀐다. 테두리와 손잡이는 이 화면에만 있다 */
export function PosterStage({ poster, out, laid, still, stand, brief, picked, onPick, onPart, onPhoto }: StageProps) {
  const box = useRef<HTMLDivElement>(null);
  const { photo } = poster.outs[out];
  const area = laid.photo;
  /** 화면 1px 이 폭 1000 에서 얼마인지 */
  const unit = () => UNIT / (box.current?.clientWidth || UNIT);
  return (
    <div className="absolute inset-0 grid place-items-center p-6 [container-type:size]" onPointerDown={(e) => e.target === e.currentTarget && onPick(null)}>
      <div ref={box} data-poster={out} className="relative shadow-object" style={{ aspectRatio: `${laid.w} / ${laid.h}`, width: `min(100cqw, 100cqh * ${laid.w / laid.h})` }}>
        <PosterCanvas poster={poster} out={out} laid={laid} still={still} className="block h-full w-full bg-line" />
        {stand && <PosterCanvas poster={poster} out={out} laid={stand} still={still} className="pointer-events-none absolute inset-0 h-full w-full opacity-25" />}
        {area && <PhotoGrip on={picked === "photo"} locked={isLocked(poster, "photo")} h={laid.h} area={area} unit={unit} photo={photo} onPick={() => onPick("photo")} onMove={(from, dx, dy, key) => still && onPhoto(dragPhoto(from, bledArea(laid, area, bleedOf(poster, out)), still.w, still.h, dx, dy), key)} />}
        {laid.parts.map((b) => (
          <PartGrip key={b.id} b={b} laid={laid} label={partLabel(b.id, brief)} on={picked === b.id} locked={isLocked(poster, b.id)} k={partOf(poster.outs[out], b.id).k} unit={unit} onPick={() => onPick(b.id)} onPart={(part, key) => onPart(b.id, part, key)} />
        ))}
      </div>
    </div>
  );
}

type PhotoGripProps = { on: boolean; locked: boolean; h: number; area: Box; unit: () => number; photo: PhotoLook; onPick: () => void; onMove: (from: PhotoLook, dx: number, dy: number, key: string) => void };
function PhotoGrip({ on, locked, h, area, unit, photo, onPick, onMove }: PhotoGripProps) {
  const drag = useDrag<PhotoLook>((from, dx, dy, key) => onMove(from, dx * unit(), dy * unit(), key));
  const free = on && !locked;
  return (
    <button
      type="button"
      aria-label="사진"
      aria-pressed={on}
      onClick={onPick}
      onKeyDown={(e) => {
        const a = ARROWS[e.key];
        if (!a || !free) return;
        e.preventDefault();
        const far = UNIT * (e.shiftKey ? FAR : STEP) * 2;
        onMove(photo, a[0] * far, a[1] * far, "photo-keys");
      }}
      onPointerDown={(e) => free && drag.start(e, photo)}
      {...drag.on}
      className={cn("absolute inset-x-0 touch-none ring-inset", on ? "ring-2 ring-brand-500" : "hover:ring-2 hover:ring-white/70", free && "cursor-move")}
      style={{ top: pct(area.y0, h), height: pct(area.y1 - area.y0, h) }}
    />
  );
}

const CORNERS = ["-top-1.5 -left-1.5 cursor-nwse-resize", "-top-1.5 -right-1.5 cursor-nesw-resize", "-bottom-1.5 -left-1.5 cursor-nesw-resize", "-right-1.5 -bottom-1.5 cursor-nwse-resize"];
type PartGripProps = { b: PartBox; laid: Laid; label: string; on: boolean; locked: boolean; k: number; unit: () => number; onPick: () => void; onPart: (part: Partial<PartLook>, key: string) => void };
function PartGrip({ b, laid, label, on, locked, k, unit, onPick, onPart }: PartGripProps) {
  const box = useRef<HTMLDivElement>(null);
  const move = useDrag<PartBox>((from, dx, dy, key) => onPart({ dx: from.dx + (dx * unit()) / UNIT, dy: from.dy + (dy * unit()) / UNIT }, key));
  /** 가운데에서 멀어진 만큼 크게 */
  const size = useDrag<{ k: number; x: number; y: number; far: number }>((from, _dx, _dy, key, e) => onPart({ k: Math.round(Math.min(K.max, Math.max(K.min, (from.k * Math.hypot(e.clientX - from.x, e.clientY - from.y)) / from.far)) * 100) / 100 }, key));
  const grow = (e: PointerEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
    size.start(e, { k, x, y, far: Math.max(1, Math.hypot(e.clientX - x, e.clientY - y)) });
  };
  const onKey = (e: KeyboardEvent) => {
    const a = ARROWS[e.key];
    if (!a || !on || locked) return;
    e.preventDefault();
    const far = e.shiftKey ? FAR : STEP;
    onPart({ dx: b.dx + a[0] * far, dy: b.dy + a[1] * far }, `${b.id}-keys`);
  };
  return (
    <div ref={box} className={cn("absolute -m-1.5 box-content p-1.5", on && "z-10")} style={{ left: pct(b.x0, laid.w), top: pct(b.y0, laid.h), width: pct(b.x1 - b.x0, laid.w), height: pct(b.y1 - b.y0, laid.h) }}>
      <button
        type="button"
        data-part={b.id}
        aria-label={`${label} ${b.lines.join(" ")}`}
        aria-pressed={on}
        onClick={onPick}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          onPick();
          if (!locked) move.start(e, b);
        }}
        {...move.on}
        className={cn("absolute inset-0 touch-none border-2", on ? "border-brand-500" : "border-transparent hover:border-white/70", !locked && "cursor-move")}
      />
      {on && !locked && CORNERS.map((c) => <span key={c} aria-hidden data-corner onPointerDown={grow} {...size.on} className={cn("absolute h-3 w-3 touch-none rounded-full border-2 border-white bg-brand-500", c)} />)}
    </div>
  );
}
