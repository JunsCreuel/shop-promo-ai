"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

const svg = "h-6 w-6";
const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const round = "press grid h-11 w-11 shrink-0 place-items-center text-white";
/** 0:00.8 */
export const clock = (t: number) => `${Math.floor(t / 60)}:${(Math.floor((t % 60) * 10 + 0.001) / 10).toFixed(1).padStart(4, "0")}`;

type PlayerProps = { video: RefObject<HTMLVideoElement | null>; src: string; poster: string; seconds: number; time: number; onTime: (t: number) => void; onSeek: (t: number) => void };

/** 세로 영상과 그 위의 재생 조작 */
export function Player({ video, src, poster, seconds, time, onTime, onSeek }: PlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState(false);
  const tick = useRef(0);
  useEffect(() => {
    if (!playing) return;
    const step = () => {
      if (video.current) onTime(Math.min(seconds, video.current.currentTime));
      tick.current = requestAnimationFrame(step);
    };
    tick.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(tick.current);
  }, [playing, video, seconds, onTime]);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => undefined);
    else el.pause();
  };
  const full = () => {
    const el = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    // 아이폰은 영상만 전체 화면으로 키운다
    if (el?.requestFullscreen) void el.requestFullscreen().catch(() => undefined);
    else el?.webkitEnterFullscreen?.();
  };
  return (
    <div className="relative min-h-80 flex-1 overflow-hidden rounded-card bg-ink">
      <video
        ref={video}
        src={src}
        poster={poster || undefined}
        playsInline
        preload="auto"
        muted={muted}
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => onTime(seconds)}
        onError={() => setFailed(true)}
        className="absolute inset-0 h-full w-full object-contain"
      />
      {failed && (
        <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-ink p-6 text-center text-base text-white">
          영상을 불러오지 못했어요.
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              video.current?.load();
            }}
            className="press h-12 rounded-btn bg-white px-5 font-semibold text-ink"
          >
            다시 불러오기
          </button>
        </div>
      )}
      {!failed && (
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-2 pt-8 pb-2">
          <div className="flex items-center">
            <button type="button" aria-label={playing ? "일시 정지" : "재생"} onClick={toggle} className={round}>
              <svg viewBox="0 0 24 24" aria-hidden className={svg}>
                {playing ? <path d="M8 5v14M16 5v14" stroke="currentColor" strokeWidth={4} /> : <path d="M7 4.5v15l12-7.5-12-7.5Z" fill="currentColor" />}
              </svg>
            </button>
            <span className="text-sm text-white tabular-nums">
              {clock(time)} / {clock(seconds)}
            </span>
            <button type="button" aria-label={muted ? "소리 켜기" : "소리 끄기"} onClick={() => setMuted(!muted)} className={`${round} ml-auto`}>
              <svg viewBox="0 0 24 24" aria-hidden className={svg} {...line}>
                <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor" />
                {muted ? <path d="m16 9.5 5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />}
              </svg>
            </button>
            <button type="button" aria-label="전체 화면" onClick={full} className={round}>
              <svg viewBox="0 0 24 24" aria-hidden className={svg} {...line}>
                <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
              </svg>
            </button>
          </div>
          <div className="relative mx-2 h-6 has-focus-visible:outline-2 has-focus-visible:outline-white">
            <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-white/60" />
            <span className="absolute top-1/2 left-0 h-0.5 -translate-y-1/2 bg-brand-500" style={{ width: `${(time / seconds) * 100}%` }} />
            <span className="absolute top-1/2 h-3 w-3 -translate-1/2 rounded-full bg-brand-500" style={{ left: `${(time / seconds) * 100}%` }} />
            <input type="range" aria-label="재생 위치" aria-valuetext={clock(time)} min={0} max={seconds} step={0.1} value={time} onChange={(e) => onSeek(Number(e.target.value))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </div>
        </div>
      )}
    </div>
  );
}
