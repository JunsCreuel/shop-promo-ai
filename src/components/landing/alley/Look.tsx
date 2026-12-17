"use client";

import { useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";

/**
 * 첫 화면 예시를 직접 보는 부품: 포스터 크게 보기 · 카드뉴스 넘기기 · 시안 바꿔 보기 · 릴스 재생 (DESIGN.md 8장).
 */
const LINE = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** 눌러서 크게 보는 포스터. 부모가 자리와 폭을 정한다 */
export function Zoom({ src, alt, width, height, className = "" }: { src: string; alt: string; width: number; height: number; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${alt} 크게 보기`} className="group relative block w-full cursor-zoom-in">
        {/* eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 결과물 */}
        <img src={src} alt="" width={width} height={height} loading="lazy" className={`block h-auto w-full ${className}`} />
        <span aria-hidden className="absolute -bottom-3.5 -right-3.5 z-10 grid h-8 w-8 place-items-center rounded-full bg-white text-ink shadow-object transition-transform duration-200 group-hover:scale-110 motion-reduce:transform-none lg:h-9 lg:w-9">
          <svg viewBox="0 0 20 20" className="h-4 w-4" {...LINE}>
            <path d="M12 3h5v5M17 3l-6 6M8 17H3v-5M3 17l6-6" />
          </svg>
        </span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={alt} className="sm:w-fit sm:max-w-[92vw]">
        {/* eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 결과물 */}
        <img src={src} alt={alt} width={width} height={height} className="mx-auto block h-auto max-h-[74vh] w-auto max-w-full" />
      </Modal>
    </>
  );
}

/** 카드뉴스 넘기기: 이전 · 다음 단추와 좌우로 밀기 */
export function CardDeck({ cards }: { cards: readonly { src: string; alt: string }[] }) {
  const [at, setAt] = useState(0);
  const from = useRef<number | null>(null);
  const go = (by: number) => setAt((i) => Math.min(cards.length - 1, Math.max(0, i + by)));
  const arrow = (by: number, label: string, d: string, side: string) => (
    <button type="button" onClick={() => go(by)} disabled={by < 0 ? at === 0 : at === cards.length - 1} aria-label={label} className={`absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-object disabled:invisible ${side}`}>
      <svg viewBox="0 0 20 20" className="h-5 w-5" {...LINE}>
        <path d={d} />
      </svg>
    </button>
  );
  return (
    <div role="group" aria-roledescription="넘겨 보는 카드" aria-label={`카드뉴스 ${cards.length}장`} className="relative aspect-[4/5] touch-pan-y select-none overflow-hidden" onPointerDown={(e) => (from.current = e.clientX)} onPointerUp={(e) => {
        const moved = from.current === null ? 0 : e.clientX - from.current;
        from.current = null;
        if (Math.abs(moved) > 36) go(moved < 0 ? 1 : -1);
      }}>
      <div className="flex h-full transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ transform: `translateX(-${at * 100}%)` }}>
        {cards.map((c, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- 우리가 만든 결과물
          <img key={c.src} src={c.src} alt={c.alt} aria-hidden={i !== at} width={1080} height={1350} loading="lazy" draggable={false} className="block h-full w-full shrink-0" />
        ))}
      </div>
      {arrow(-1, "이전 카드", "M12.5 4l-6 6 6 6", "left-3")}
      {arrow(1, "다음 카드", "M7.5 4l6 6-6 6", "right-3")}
      <p aria-live="polite" className="absolute right-3 top-3 rounded-full bg-ink/70 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-white">
        {at + 1} / {cards.length}
      </p>
    </div>
  );
}

/** 같은 크기 칸에서 바꿔 보는 시안. 비율이 다른 그림은 잘리지 않게 칸 안에 맞춘다 */
export function Versions({ items, first }: { items: readonly { name: string; src: string; alt: string; width: number; height: number }[]; first: number }) {
  const [at, setAt] = useState(first);
  return (
    <div>
      <div role="group" aria-label="시안 고르기" className="flex border-b border-line">
        {items.map((v, i) => (
          <button key={v.name} type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={`h-12 flex-1 border-b-2 text-base ${i === at ? "border-ink font-bold text-ink" : "border-transparent text-muted hover:text-ink"}`}>
            {v.name}
          </button>
        ))}
      </div>
      <div className="mt-5 grid">
        {items.map((v, i) => (
          <div key={v.name} inert={i !== at} className={`col-start-1 row-start-1 grid aspect-[2/3] items-center transition-opacity duration-200 motion-reduce:transition-none ${i === at ? "" : "opacity-0"}`}>
            <Zoom src={v.src} alt={v.alt} width={v.width} height={v.height} className="shadow-object" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** 릴스 한 편. 누르면 재생하고 다시 누르면 멈춘다 (소리 없는 영상) */
export function ReelPlayer({ src, poster, label }: { src: string; poster: string; label: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [done, setDone] = useState(0);
  const [bad, setBad] = useState(false);
  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setBad(true));
    else el.pause();
  };
  return (
    <div className="relative h-full w-full">
      <video
        ref={video}
        src={src}
        poster={poster}
        preload="none"
        playsInline
        muted
        aria-label={label}
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
        onEnded={() => setOn(false)}
        onError={() => setBad(true)}
        onTimeUpdate={(e) => setDone(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
        className="absolute inset-0 block h-full w-full object-cover"
      />
      <button type="button" onClick={toggle} aria-label={on ? "릴스 정지" : "릴스 재생"} className="group absolute inset-0 grid place-items-center">
        <span aria-hidden className={`grid h-20 w-20 place-items-center rounded-full bg-white text-ink transition-opacity md:h-[clamp(44px,5vw,80px)] md:w-[clamp(44px,5vw,80px)] duration-200 ${on ? "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" : ""}`}>
          <svg viewBox="0 0 24 24" className="h-[45%] w-[45%]" fill="currentColor">
            <path d={on ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 4.5v15l12-7.5z"} />
          </svg>
        </span>
      </button>
      {bad && (
        <p role="alert" className="absolute inset-x-0 top-0 bg-ink/80 p-3 text-center text-sm">
          영상을 열지 못했어요. 잠시 뒤 다시 눌러 주세요.
        </p>
      )}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-white/30">
        <span className="block h-full origin-left bg-white" style={{ transform: `scaleX(${done})` }} />
      </span>
    </div>
  );
}
