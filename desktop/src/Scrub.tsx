import { useRef, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { Strip } from "./strip";

type ScrubProps = { label: string; strip: Strip | undefined; length: number; at: number; onAt: (at: number) => void; /** 띠 위에 겹쳐 보일 것 */ children?: ReactNode; className?: string };
/** 영상에서 뽑은 화면을 이어 붙인 띠. 누르거나 끌거나 화살표로 훑는다 */
export function Scrub({ label, strip, length, at, onAt, children, className }: ScrubProps) {
  const box = useRef<HTMLDivElement>(null);
  const jump = (e: PointerEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (r) onAt(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * length * 10) / 10);
  };
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        ref={box}
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={length}
        aria-valuenow={at}
        aria-valuetext={`${at.toFixed(1)}초`}
        tabIndex={0}
        onKeyDown={(e) => {
          const by = e.key === "ArrowLeft" ? -0.2 : e.key === "ArrowRight" ? 0.2 : 0;
          if (!by) return;
          e.preventDefault();
          e.stopPropagation();
          onAt(Math.round(Math.min(length, Math.max(0, at + by)) * 10) / 10);
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          jump(e);
        }}
        onPointerMove={(e) => e.buttons > 0 && jump(e)}
        className="relative flex h-12 min-w-0 flex-1 cursor-ew-resize touch-none overflow-hidden rounded-print bg-ink select-none"
      >
        {strip?.map((f) => (
          <img key={f.at} src={f.src} alt="" draggable={false} className="h-full min-w-0 flex-1 object-cover" />
        ))}
        {children}
        <span className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 bg-brand-500" style={{ left: `${Math.min(1, at / length) * 100}%` }} />
      </div>
      <span className="w-24 shrink-0 text-right text-sm text-body tabular-nums">
        {at.toFixed(1)} / {length.toFixed(1)}초
      </span>
    </div>
  );
}
