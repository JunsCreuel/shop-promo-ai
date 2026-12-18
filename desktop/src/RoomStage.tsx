import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { Icon } from "@/components/ui/Icon";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { ZOOM, draftName, fitWidth, type Draft, type Facts, type Note, type Order } from "./roomDrafts";
import { Mark } from "./icons";
import { isVideo, mediaUrl } from "./project";
import { FREE, Tool } from "./RoomParts";

export type Spot = { draft: string; x: number; y: number };
type ArtsProps = {
  project: string;
  /** 한 장이면 크게, 두 장이면 같은 배율로 나란히 */
  arts: readonly Draft[];
  all: readonly Draft[];
  notes: readonly Note[];
  pins: boolean;
  active: string;
  placing: boolean;
  spot: Spot | null;
  scale: number;
  onScale: (n: number) => void;
  onPlacing: () => void;
  onSpot: (s: Spot) => void;
  onNote: (id: string) => void;
  /** 보기 도구 줄 앞에 더 놓을 것 (비교 · 주석) */
  extra?: ReactNode;
  /** 무대 아래 (시안 줄) */
  foot?: ReactNode;
};

/** 시안 무대. 번호는 화면에만 얹는다 */
export function RoomArts({ project, arts, all, notes, pins, active, placing, spot, scale, onScale, onPlacing, onSpot, onNote, extra, foot }: ArtsProps) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  // 목록에서 고른 요청의 번호가 확대한 화면 밖에 있으면 데려온다
  useEffect(() => {
    if (active) box.current?.querySelector(`[data-pin="${CSS.escape(active)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active, arts.length]);
  const two = arts.length > 1;
  const ratio = arts[0].w / arts[0].h;
  const width = fitWidth(size, ratio, two) * scale;
  const put = (e: MouseEvent, d: Draft) => {
    if (!placing) return;
    const r = e.currentTarget.getBoundingClientRect();
    const at = (v: number, low: number, high: number) => Math.round(Math.min(high, Math.max(low, v * 100)) * 10) / 10;
    onSpot({ draft: d.id, x: at((e.clientX - r.x) / r.width, 2, 94), y: at((e.clientY - r.y) / r.height, 7, 100) });
  };
  const pin = "absolute grid h-[29px] w-[29px] -translate-x-[20%] -translate-y-[90%] place-items-center rounded-full rounded-bl-[3px] border-2 border-white text-[13px] leading-none font-bold text-white tabular-nums shadow-[0_2px_5px_#17261955]";
  return (
    <div className="dots relative flex min-h-0 flex-1 flex-col">
      <div ref={box} className="min-h-0 flex-1 overflow-auto">
        <div className="flex min-h-full w-max min-w-full px-[30px] py-5">
          <div className={cn("m-auto flex", two && "gap-[18px]")}>
            {size.w > 0 &&
              arts.map((d, i) => (
                <figure key={d.id}>
                  {two && (
                    <figcaption className="mb-2.5 flex items-center justify-between gap-2 text-[13px] font-semibold" style={{ width }}>
                      <span className="truncate">{`V${d.n} ${draftName(d, all)}`}</span>
                      <span className="shrink-0 text-[11px] font-normal text-muted">{i ? "수정 후" : "수정 전"}</span>
                    </figcaption>
                  )}
                  <div className={cn("relative shadow-[0_8px_22px_#00000021,0_1px_3px_#00000017]", placing && "cursor-crosshair")} style={{ width, aspectRatio: d.w / d.h }} onClick={(e) => put(e, d)}>
                    <img src={mediaUrl(project, d.file)} alt={`V${d.n} ${draftName(d, all)}`} draggable={false} className="block h-full w-full" />
                    {pins &&
                      notes.map(
                        (n) =>
                          n.draft === d.id &&
                          n.x !== null && (
                            <button
                              key={n.id}
                              type="button"
                              data-pin={n.id}
                              aria-label={`수정 요청 ${n.n}: ${n.text}`}
                              title={n.text}
                              onClick={(e) => {
                                if (placing) return;
                                e.stopPropagation();
                                onNote(n.id);
                              }}
                              className={cn(pin, n.id === active ? "bg-[var(--color-mark)]" : "bg-brand-500 hover:bg-[var(--color-mark)]", n.done && n.id !== active && "opacity-60", placing && "pointer-events-none")}
                              style={{ left: `${n.x}%`, top: `${n.y}%` }}
                            >
                              {n.n}
                            </button>
                          ),
                      )}
                    {spot?.draft === d.id && (
                      <span aria-hidden className={cn(pin, "bg-[var(--color-mark)]")} style={{ left: `${spot.x}%`, top: `${spot.y}%` }}>
                        +
                      </span>
                    )}
                  </div>
                </figure>
              ))}
          </div>
        </div>
      </div>
      {foot}
      <div role="toolbar" aria-label="보기" className="absolute top-1/2 right-3 z-10 flex -translate-y-1/2 flex-col items-center gap-[3px] rounded-[10px] border border-line-soft bg-surface/95 p-[5px] shadow-[0_2px_7px_#0000000e]">
        {extra}
        <Tool label="축소" disabled={scale <= ZOOM.min} onClick={() => onScale(scale - ZOOM.step)}>
          <Mark name="minus" className="h-[17px] w-[17px]" />
        </Tool>
        <span role="status" aria-label="배율" className="w-8 text-center text-[11px] font-medium tabular-nums">{`${Math.round(scale * 100)}%`}</span>
        <Tool label="확대" disabled={scale >= ZOOM.max} onClick={() => onScale(scale + ZOOM.step)}>
          <Icon name="plus" className="h-[17px] w-[17px]" />
        </Tool>
        <span className="my-1 h-px w-[17px] bg-line-soft" />
        <Tool label="화면에 맞춤" disabled={scale === 1} onClick={() => onScale(1)}>
          <Mark name="full" className="h-[17px] w-[17px]" />
        </Tool>
        <Tool label="수정 위치 지정" on={placing} onClick={onPlacing}>
          <Icon name="message" className="h-[17px] w-[17px]" />
        </Tool>
      </div>
    </div>
  );
}

/** 받은 자료 한 개 */
export function RoomSource({ project, source, foot }: { project: string; source: Source; foot?: ReactNode }) {
  const url = mediaUrl(project, source.id);
  const look = "max-h-full max-w-full shadow-[0_8px_22px_#00000021]";
  return (
    <div className="dots flex min-h-0 flex-1 flex-col items-center gap-5 p-[30px]">
      <div className="grid min-h-0 w-full flex-1 place-items-center">{isVideo(source.id) ? <video src={url} controls className={look} /> : <img src={url} alt={source.shows || source.name} className={cn(look, "min-h-0 object-contain")} />}</div>
      {foot}
    </div>
  );
}

/** 제작 의뢰: 사진을 크게, 확인한 정보를 아래에 */
export function RoomBrief({ project, facts, order, hero }: { project: string; facts: Facts; order: Order | undefined; hero: Source | undefined }) {
  const rows = [
    ["사용 장소", order?.place],
    ["넣을 문구", facts.words],
    ["디자인 방향", facts.wish],
    ["제외할 내용", order?.except],
  ] as const;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-[min(93%,700px)] px-2.5 py-[30px]">
        <p className="mb-2 text-[13px] text-muted">{[facts.shop || "가게 선택 전", "매장 포스터"].join(" · ")}</p>
        <h1 className="text-[25px] leading-[1.3] font-bold tracking-[-0.045em] break-keep">{facts.title}</h1>
        {hero && (
          <>
            {isVideo(hero.id) ? <video src={`${mediaUrl(project, hero.id)}#t=0.5`} muted className="mt-[18px] aspect-[1.82] w-full rounded-[10px] object-cover" /> : <img src={mediaUrl(project, hero.id)} alt="" className="mt-[18px] aspect-[1.82] w-full rounded-[10px] object-cover object-[50%_60%]" />}
            <p className="mt-2.5 flex items-center gap-2 text-[13px]">
              <Icon name="image" className="h-4 w-4 shrink-0" />
              <span className="min-w-0 truncate">{hero.shows || hero.name}</span>
              <span className="ml-auto shrink-0 text-muted">제품 원본</span>
            </p>
          </>
        )}
        <dl className="mt-[22px]">
          {rows.map(([name, value]) => (
            <div key={name} className="flex gap-3 border-t border-line-soft py-[13px]">
              <dt className="w-[98px] shrink-0 text-muted">{name}</dt>
              <dd className={cn("min-w-0 font-medium whitespace-pre-line", !value && "text-muted")}>{value || FREE}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

type ThumbsProps = {
  project: string;
  drafts: readonly Draft[];
  /** 보고 있는 시안 */
  on: string;
  /** 사이트가 그리고 있는 시안 수 */
  coming: number;
  onPick: (d: Draft) => void;
};
/** 무대 아래 시안 줄. 고른 시안은 주황 테두리 */
export function RoomThumbs({ project, drafts, on, coming, onPick }: ThumbsProps) {
  const ratio = drafts[0] ? drafts[0].w / drafts[0].h : 3 / 4;
  const tall = "h-[clamp(84px,15vh,150px)]";
  return (
    <div role="group" aria-label="시안" className="flex shrink-0 gap-3 overflow-x-auto px-6 pt-1 pb-5">
      <div className="mx-auto flex gap-3">
        {drafts.map((d) => (
          <button key={d.id} type="button" aria-pressed={d.id === on} aria-label={`V${d.n} ${draftName(d, drafts)}`} title={`V${d.n} ${draftName(d, drafts)}`} onClick={() => onPick(d)} className={cn("press shrink-0 rounded-[5px] border-2 p-[3px]", d.id === on ? "border-brand-500" : "border-transparent hover:border-line")}>
            <img src={mediaUrl(project, d.file)} alt="" draggable={false} className={cn("block w-auto", tall)} style={{ aspectRatio: d.w / d.h }} />
          </button>
        ))}
        {Array.from({ length: coming }, (_, i) => (
          <span key={i} role="status" aria-label="시안 만드는 중" className="shrink-0 p-[5px]">
            <span className={cn("grid place-items-center bg-surface text-muted", tall)} style={{ aspectRatio: ratio }}>
              <Spinner className="h-5 w-5" />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
