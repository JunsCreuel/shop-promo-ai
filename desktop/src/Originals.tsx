import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { Go, IconButton, Plain } from "./controls";
import { Formats } from "./Formats";
import { clock } from "./fields";
import { Mark } from "./icons";
import { About, Marker } from "./About";
import { MAX_SOURCES, chosen, isVideo, mediaUrl, usedBy, type ChannelId, type Project } from "./project";
import { Scrub } from "./Scrub";
import type { Frames } from "./frames";
import type { Import, Incoming } from "./useImport";

type Props = {
  project: Project;
  frames: Frames;
  lost: readonly string[];
  get: Import;
  picked: string;
  /** 이미 만든 결과물. 하나라도 있으면 새 형식은 위의 "다른 형식으로 만들기"에서 고른다 */
  made: readonly ChannelId[];
  looking: boolean;
  look: { bad: boolean; text: string } | null;
  onPick: (id: string) => void;
  onSource: (id: string, part: Partial<Source>, key?: string) => void;
  onUse: (id: string, on: boolean) => void;
  onDrop: (id: string) => void;
  onWrite: (text: string) => void;
  onMake: (c: ChannelId) => void;
  onLook: () => void;
  /** 저장한 작업이 하나도 없을 때만: 사본에서 시작하기 */
  onBring?: () => void;
};

/** 받은 원본을 여는 곳. 비어 있으면 가져오는 자리, 있으면 크게 보고 고르는 자리 */
export function Originals(props: Props) {
  const { project, get, onWrite, onMake, made } = props;
  const [writing, setWriting] = useState(false);
  const text = project.brief.notice;
  const waiting = get.incoming.find((o) => o.file && !o.why);
  if (project.sources.length || waiting) return <Table {...props} />;
  if (writing || text.trim())
    return (
      <div className="flex h-full flex-col items-center bg-line-soft px-6 pt-8">
        <textarea autoFocus aria-label="알릴 내용" placeholder="이번에 알릴 내용" value={text} maxLength={2000} onChange={(e) => onWrite(e.target.value)} className="min-h-0 w-full max-w-2xl flex-1 resize-none rounded-print bg-surface p-10 text-lg leading-loose shadow-object outline-none placeholder:text-faint" />
        <div className="flex w-full max-w-2xl items-center py-5">
          <Plain onClick={get.pick}>
            <Icon name="image" className="h-4 w-4" />
            사진·영상 가져오기
          </Plain>
          {!text.trim() && <Plain onClick={() => setWriting(false)}>글쓰기 닫기</Plain>}
          {text.trim() && made.length === 0 && <Formats className="ml-auto" pic="" text={text} made={[]} photos={false} onMake={onMake} />}
        </div>
      </div>
    );
  return (
    <div className="relative grid h-full place-items-center bg-line-soft">
      {(["top-6 left-6 border-t-2 border-l-2", "top-6 right-6 border-t-2 border-r-2", "bottom-6 left-6 border-b-2 border-l-2", "bottom-6 right-6 border-b-2 border-r-2"] as const).map((c) => (
        <span key={c} aria-hidden className={cn("absolute h-12 w-12 border-faint", c)} />
      ))}
      <div className="flex flex-col items-center gap-3">
        <Go autoFocus onClick={get.pick} className="h-16 px-9 text-lg!">
          사진·영상 가져오기
        </Go>
        <Plain onClick={() => setWriting(true)} className="h-11 text-base!">
          글부터 쓰기
        </Plain>
        {props.onBring && (
          <Plain onClick={props.onBring} className="text-muted">
            저장한 사본 열기
          </Plain>
        )}
        <Failed list={get.incoming} onPick={get.pick} onClose={get.dismiss} className="mt-4" />
      </div>
    </div>
  );
}

/** 가져오지 못한 파일마다 까닭과 다시 고르는 길 */
function Failed({ list, onPick, onClose, className }: { list: readonly Incoming[]; onPick: () => void; onClose: (key: string) => void; className?: string }) {
  const bad = list.filter((o) => o.why);
  if (!bad.length) return null;
  return (
    <ul className={cn("space-y-2", className)}>
      {bad.map((o) => (
        <li key={o.key} role="alert" className="flex items-center gap-1 rounded-btn bg-surface py-1 pr-1 pl-4 text-sm">
          <span className="max-w-56 truncate font-semibold">{o.name}</span>
          <span className="px-2 whitespace-nowrap text-danger">{o.why}</span>
          <Plain
            onClick={() => {
              onClose(o.key);
              onPick();
            }}
          >
            다른 파일 고르기
          </Plain>
          <IconButton label={`${o.name} 알림 닫기`} onClick={() => onClose(o.key)}>
            <Icon name="x" className="h-4 w-4" />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}

function Table({ project, frames, lost, get, picked, made, looking, look, onPick, onSource, onUse, onDrop, onMake, onLook }: Props) {
  const { sources } = project;
  const [about, setAbout] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const now = sources.find((s) => s.id === picked) ?? sources[0];
  const using = chosen(project);
  const waiting = get.incoming.filter((o) => o.file && !o.why);
  const [mark, setMark] = useState<"subject" | "point" | null>(null);
  const move = (by: number) => {
    const next = sources[sources.indexOf(now) + by];
    if (!next) return;
    onPick(next.id);
    document.getElementById(`original-${next.id}`)?.focus();
  };
  const closeAbout = () => {
    setAbout(false);
    setMark(null);
    opener.current?.focus();
  };
  const used = now ? usedBy(project, now.id) : "";
  return (
    <div className="flex h-full flex-col bg-line-soft">
      <div className="relative min-h-0 flex-1">
        {now ? <Viewer key={now.id} project={project.id} source={now} frames={frames} mark={about ? mark : null} aside={about} onMark={(box) => mark && onSource(now.id, { [mark]: box })} /> : <Waiting project={project.id} one={waiting[0]} />}
        {now && (
          <div className="absolute top-3 left-4 flex items-center">
            <Plain ref={opener} on={about} aria-expanded={about} onClick={() => (about ? closeAbout() : setAbout(true))}>
              원본 설명
            </Plain>
            <Plain disabled={Boolean(used)} title={used ? `${used}에서 사용 중` : undefined} onClick={() => onDrop(now.id)}>
              원본 삭제
            </Plain>
          </div>
        )}
        {about && now && <About key={now.id} project={project} source={now} mark={mark} looking={looking} look={look} onMark={setMark} onLook={onLook} onChange={(part, key) => onSource(now.id, part, key)} onClose={closeAbout} />}
        {lost.length > 0 && (
          <div className="absolute top-14 left-4 z-10 space-y-2">
            {lost.map((name) => (
              <p key={name} role="alert" className="rounded-btn bg-surface px-4 py-2 text-sm text-danger">
                작업 폴더에서 찾지 못했어요: {name}
              </p>
            ))}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-end gap-6 bg-surface px-4 pt-3 pb-3">
        <ul aria-label="원본" className="-m-1 flex min-w-0 flex-1 items-end gap-2 overflow-x-auto p-1" onKeyDown={(e) => (e.key === "ArrowRight" ? move(1) : e.key === "ArrowLeft" ? move(-1) : undefined)}>
          {sources.map((s, n) => (
            <Tile key={s.id} project={project.id} source={s} n={n} on={s.id === now?.id} onPick={() => onPick(s.id)} onUse={(on) => onUse(s.id, on)} />
          ))}
          {waiting.map((o) => (
            <li key={o.key} role="status" aria-label={`${o.name} 준비 중`} className="relative h-24 w-20 shrink-0 overflow-hidden rounded-btn bg-ink">
              <Raw project={project.id} file={o.file ?? ""} className="h-full w-full object-cover opacity-50" />
              <span className="absolute inset-x-0 bottom-1 text-center text-xs font-semibold text-white">준비 중</span>
            </li>
          ))}
          {get.incoming
            .filter((o) => o.why)
            .map((o) => (
              <li key={o.key} role="alert" className="relative flex h-24 w-40 shrink-0 flex-col rounded-btn border border-danger p-2 text-sm">
                <span className="truncate pr-6 font-semibold">{o.name}</span>
                <span className="text-danger">{o.why}</span>
                <button
                  type="button"
                  onClick={() => {
                    get.dismiss(o.key);
                    get.pick();
                  }}
                  className="press mt-auto self-start font-semibold underline underline-offset-4"
                >
                  다른 파일 고르기
                </button>
                <button type="button" aria-label={`${o.name} 알림 닫기`} onClick={() => get.dismiss(o.key)} className="press absolute top-1 right-1 p-1.5">
                  <Icon name="x" className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          <li className="shrink-0">
            <button type="button" disabled={sources.length >= MAX_SOURCES} title={sources.length >= MAX_SOURCES ? `자료 최대 ${MAX_SOURCES}개` : undefined} onClick={get.pick} className="press flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-btn text-sm font-semibold hover:bg-ink/5 disabled:text-faint">
              <Icon name="plus" />
              더 가져오기
            </button>
          </li>
        </ul>
        {made.length === 0 && (
          <div className="shrink-0 border-l border-line pl-4">
            <p className="px-2 text-sm">
              <b className="tabular-nums">{using.length}개</b>로 만들기
            </p>
            <Formats pic={using[0] ? picOf(project.id, using[0]) : ""} text={project.brief.notice} made={[]} photos={using.length > 0} onMake={onMake} />
          </div>
        )}
      </div>
    </div>
  );
}
export const picOf = (project: string, s: Source) => (s.kind === "photo" ? mediaUrl(project, s.id) : s.thumb);

/** 파일 그대로 (재기 전에도 바로 보인다) */
const Raw = ({ project, file, className }: { project: string; file: string; className: string }) => (isVideo(file) ? <video src={mediaUrl(project, file)} muted preload="metadata" className={className} /> : <img src={mediaUrl(project, file)} alt="" className={className} />);
const Waiting = ({ project, one }: { project: string; one: Incoming | undefined }) => (
  <div className="grid h-full place-items-center p-6">
    {one?.file && <Raw project={project} file={one.file} className="max-h-full max-w-full object-contain opacity-60" />}
  </div>
);

function Tile({ project, source: s, n, on, onPick, onUse }: { project: string; source: Source; n: number; on: boolean; onPick: () => void; onUse: (on: boolean) => void }) {
  const kind = s.kind === "video" ? "영상" : "사진";
  const name = s.shows || `${kind} ${n + 1}`;
  const wide = Math.round(Math.min(168, Math.max(54, (96 * s.width) / s.height)));
  return (
    <li className="relative shrink-0">
      <button id={`original-${s.id}`} type="button" aria-label={`${name} 보기`} aria-current={on || undefined} title={s.name} onClick={onPick} style={{ width: wide }} className={cn("press block h-24 overflow-hidden rounded-btn bg-ink outline-offset-0", on && "ring-3 ring-brand-500")}>
        <img src={picOf(project, s)} alt="" className={cn("h-full w-full object-cover", s.off && "opacity-35")} />
        {s.kind === "video" && (
          <span className="absolute right-1 bottom-1 flex items-center gap-0.5 rounded-print bg-ink/80 px-1 text-xs text-white tabular-nums">
            <Mark name="play" className="h-2.5 w-2.5" />
            {Math.round(s.length)}초
          </span>
        )}
      </button>
      <button type="button" aria-pressed={!s.off} aria-label={`${name} ${s.off ? "선택" : "제외"}`} title={s.off ? "이번 홍보에 선택" : "이번 홍보에서 제외"} onClick={() => onUse(Boolean(s.off))} className={cn("press absolute top-1 left-1 flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-bold", s.off ? "bg-surface text-ink" : "bg-ink text-white")}>
        {s.off ? "제외" : <Icon name="check" className="h-3.5 w-3.5" />}
      </button>
    </li>
  );
}

/** 원본 한 편을 크게. 사진은 전체와 확대를, 영상은 재생과 훑기를 */
function Viewer({ project, source: s, frames, mark, aside, onMark }: { project: string; source: Source; frames: Frames; mark: "subject" | "point" | null; aside: boolean; onMark: (box: Source["subject"]) => void }) {
  const [near, setNear] = useState<{ x: number; y: number } | null>(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const ratio = s.width / s.height;
  const url = mediaUrl(project, s.id);
  const look = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };
  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => undefined);
    else el.pause();
  };
  const jump = (to: number) => {
    setAt(to);
    if (video.current) video.current.currentTime = to;
  };
  // 창 안 어디서든 스페이스로 재생 (글을 치는 중에는 아님)
  useEffect(() => {
    if (s.kind !== "video") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " || e.isComposing || (e.target as HTMLElement).closest("input, textarea, select, button, dialog, [role=slider]")) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [s.kind]);
  return (
    <div className={cn("flex h-full flex-col px-6 pt-4 pb-4", aside && "pr-[368px]")}>
      <div className="grid min-h-0 flex-1 place-items-center [container-type:size]">
        <div className="relative overflow-hidden rounded-print bg-ink" style={{ aspectRatio: ratio, width: `min(100cqw, calc(100cqh * ${ratio}))` }}>
          {s.kind === "photo" ? (
            <button type="button" aria-label={near ? "사진 전체 보기" : "사진 확대"} aria-pressed={near !== null} disabled={mark !== null} onClick={() => setNear((v) => (v ? null : { x: 50, y: 50 }))} onPointerMove={(e) => near && setNear(look(e))} className={cn("block h-full w-full", near ? "cursor-zoom-out" : "cursor-zoom-in")}>
              <img src={url} alt={s.shows || s.name} draggable={false} className="h-full w-full" style={near ? { transform: "scale(2.4)", transformOrigin: `${near.x}% ${near.y}%` } : undefined} />
            </button>
          ) : (
            <button type="button" aria-label={playing ? "원본 멈춤" : "원본 재생"} onClick={toggle} className="relative block h-full w-full">
              <video ref={video} id="source-video" src={url} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} className="block h-full w-full" />
              {!playing && (
                <span className="absolute inset-0 m-auto grid h-16 w-16 place-items-center rounded-full bg-ink/70 text-white">
                  <Mark name="play" className="h-7 w-7" />
                </span>
              )}
            </button>
          )}
          {mark && <Marker source={s} mark={mark} onMark={onMark} />}
        </div>
      </div>
      {s.kind === "video" && (
        <div className="mx-auto mt-3 flex w-full max-w-3xl items-center gap-3">
          <Scrub className="flex-1" label="영상 위치" frames={frames} source={s} at={at} ranges={(s.blank ?? []).map(([from, to]) => ({ from, to, label: "단색" }))} onAt={jump} />
          <span className="shrink-0 text-right text-sm text-body tabular-nums">
            <b className="text-ink">{clock(at)}</b>
            <span className="block text-muted">전체 {clock(s.length)}</span>
          </span>
        </div>
      )}
    </div>
  );
}
