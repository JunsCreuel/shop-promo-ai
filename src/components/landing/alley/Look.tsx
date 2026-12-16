"use client";

import { useRef, useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/Modal";

/**
 * 첫 화면 예시를 직접 보는 부품: 포스터 크게 보기 · 블로그 글 전체 · 카드뉴스 넘기기 · 릴스 재생 (DESIGN.md 8장).
 * 보는 동안에는 감싼 곳의 data-viewing="1" 로 캐릭터가 물러난다 (alley.css).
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

/** 글 전체를 여는 줄 */
export function ReadAll({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="press flex h-12 w-full items-center justify-center border-t border-line text-base font-bold hover:bg-subtle">
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} className="sm:max-w-2xl">
        {children}
      </Modal>
    </>
  );
}

/** 겹쳐 둔 카드뉴스. 앞장 · 왼쪽 뒤(앞 장) · 오른쪽 뒤(다음 장), 나머지는 뒤에 숨는다 */
const SLOT = ["z-20 left-[8em] top-[2.6em] rotate-[3deg] sm:left-[10em]", "z-10 left-[15em] top-[1.6em] rotate-[9deg] sm:left-[17em]", "left-[9em] top-[3em] rotate-0 opacity-0", "left-[1.5em] top-[5em] -rotate-[9deg]"];
export function CardDeck({ cards, first }: { cards: readonly { name: string; body: ReactNode }[]; first: number }) {
  const [at, setAt] = useState(first);
  const [seen, setSeen] = useState(false);
  const from = useRef<number | null>(null);
  const go = (by: number) => {
    setAt((i) => (i + by + cards.length) % cards.length);
    setSeen(true);
  };
  const arrow = (by: number, label: string, d: string) => (
    <button type="button" onClick={() => go(by)} aria-label={label} className="press grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink hover:bg-subtle">
      <svg viewBox="0 0 20 20" className="h-5 w-5" {...LINE}>
        <path d={d} />
      </svg>
    </button>
  );
  return (
    <div data-viewing={seen ? "1" : "0"} role="group" aria-roledescription="넘겨 보는 카드" aria-label={`카드뉴스 ${cards.length}장`}>
      <div className="relative h-[43.4em] touch-pan-y" onPointerDown={(e) => (from.current = e.clientX)} onPointerUp={(e) => {
          const moved = from.current === null ? 0 : e.clientX - from.current;
          from.current = null;
          if (Math.abs(moved) > 36) go(moved < 0 ? 1 : -1);
        }}>
        {cards.map((c, i) => {
          const slot = (i - at + cards.length) % cards.length;
          return (
            <article key={c.name} aria-label={c.name} aria-hidden={slot !== 0} className={`al-card absolute aspect-[4/5] w-[30em] select-none overflow-hidden shadow-object ${SLOT[Math.min(slot, slot === cards.length - 1 ? 3 : 2)]}`}>
              {c.body}
            </article>
          );
        })}
      </div>
      <div className="relative z-30 ml-[8em] flex w-[30em] items-center justify-center gap-4 sm:ml-[9em]">
        {arrow(-1, "이전 카드", "M12.5 4l-6 6 6 6")}
        <p aria-live="polite" className="min-w-14 text-center text-base font-semibold tabular-nums">
          {at + 1} / {cards.length}
        </p>
        {arrow(1, "다음 카드", "M7.5 4l6 6-6 6")}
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
    <div data-viewing={on ? "1" : "0"} className="relative h-full w-full">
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
        <span aria-hidden className={`grid h-20 w-20 place-items-center rounded-full bg-white text-ink transition-opacity duration-200 ${on ? "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" : ""}`}>
          <svg viewBox="0 0 24 24" className="h-9 w-9" fill="currentColor">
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
