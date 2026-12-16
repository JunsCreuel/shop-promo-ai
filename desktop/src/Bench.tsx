import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { CHANNELS, type ChannelId } from "./project";
import bench from "./samples/bench.webp";
import cafe from "./samples/home-cafe.webp";
import cards from "./samples/home-cards.webp";
import posterPic from "./samples/home-poster.webp";
import reel from "./samples/reel.webm";
import reelPic from "./samples/reel.webp";

/**
 * 작업대: 만들 것 넷을 결과물 모습으로 올려 둔다. 그림과 이름이 한 버튼이다.
 * 처음 화면과 빈 작업이 같이 쓴다. 결과물 높이는 --art 를 따른다.
 */
export function Bench({ onMake, className }: { onMake: (c: ChannelId) => void; className?: string }) {
  return (
    <ul aria-label="만들 형식" style={{ backgroundImage: `url(${bench})` }} className={cn("grid grid-cols-[0.95fr_1.1fr_1.35fr_1.15fr] items-end rounded-card bg-[#d5c3b0] bg-cover bg-center px-[3%] pt-[calc(var(--art)*0.045)] pb-[calc(var(--art)*0.05)] [--art:clamp(190px,min(38.5vh,24vw),420px)]", className)}>
      {(Object.keys(CHANNELS) as ChannelId[]).map((c) => (
        <Piece key={c} channel={c} onMake={onMake} />
      ))}
    </ul>
  );
}

const LINES = ["w-full", "w-full", "w-11/12", "w-1/2"] as const;

function Piece({ channel, onMake }: { channel: ChannelId; onMake: (c: ChannelId) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [done, setDone] = useState(0);
  // 릴스는 가리키거나 키보드로 옮겨 왔을 때 움직인다
  const look = (go: boolean) => {
    const el = video.current;
    if (!el) return;
    if (!go) el.pause();
    else if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) void el.play().catch(() => undefined);
  };
  const art: Record<ChannelId, ReactNode> = {
    reels: (
      <span className="relative block aspect-[9/16] h-[94%] overflow-hidden rounded-btn bg-ink shadow-object">
        <video ref={video} src={reel} poster={reelPic} muted loop playsInline preload="none" tabIndex={-1} onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={(e) => setDone(e.currentTarget.currentTime / (e.currentTarget.duration || 1))} className="h-full w-full object-cover" />
        <svg viewBox="0 0 24 24" className={cn("absolute inset-0 m-auto h-1/6 text-white transition-opacity duration-200", on && "opacity-0")} fill="currentColor">
          <path d="M7 4.5v15l12-7.5z" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" />
        </svg>
        <span className="absolute inset-x-[6%] bottom-[4%] h-[3px] overflow-hidden rounded-full bg-white/50">
          <span className="block h-full origin-left bg-white" style={{ transform: `scaleX(${done})` }} />
        </span>
      </span>
    ),
    poster: <img src={posterPic} alt="" className="block h-[91%] -rotate-[8deg] rounded-print shadow-object" />,
    cards: <img src={cards} alt="" className="block h-[85%] max-w-none drop-shadow-[0_10px_12px_rgb(40_28_16/0.32)]" />,
    blog: (
      <span className="flex aspect-[0.78] h-[94%] rotate-[5.4deg] flex-col rounded-print bg-surface px-[1em] pt-[1.5em] text-[calc(var(--art)/19)] shadow-object">
        <span className="text-center text-[1.65em] leading-none whitespace-nowrap" style={{ fontFamily: "MaruBuri", fontWeight: 600 }}>
          골목 안 작은 카페
        </span>
        <img src={cafe} alt="" className="mt-[1.2em] block w-full" />
        <span className="mt-[1.3em] flex flex-col gap-[0.62em]">
          {LINES.map((w, i) => (
            <span key={i} className={cn("h-[2px] bg-line", w)} />
          ))}
        </span>
      </span>
    ),
  };
  return (
    <li className="min-w-0">
      <button type="button" onClick={() => onMake(channel)} onPointerEnter={() => look(true)} onPointerLeave={() => look(false)} onFocus={() => look(true)} onBlur={() => look(false)} className="press group flex w-full flex-col items-center rounded-card">
        <span aria-hidden className="flex h-(--art) items-center transition-transform duration-200 group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5 motion-reduce:transform-none">
          {art[channel]}
        </span>
        <span className="mt-[calc(var(--art)*0.035)] flex items-center gap-2 text-xl font-bold">
          {CHANNELS[channel]}
          <Arrow className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none" />
        </span>
      </button>
    </li>
  );
}
const Arrow = ({ className }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} className={cn("h-5 w-5", className)}>
    <path d="M3.5 16.5 16 4M6.5 4H16v9.5" />
  </svg>
);
