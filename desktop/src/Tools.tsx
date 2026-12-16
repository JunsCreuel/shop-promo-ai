import { useState } from "react";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { TEXT_FONTS, round1, type Cut, type CutText, type EditPlan, type FactKey, type TextFont } from "@/lib/reels/edit";
import { frameFor, type Source } from "@/lib/reels/source";
import { swapsFor, usedIn, type Swap } from "@/lib/reels/views";
import { cn } from "@/lib/utils/cn";
import { Go, IconButton, Panel, Plain } from "./controls";
import { Slide } from "./fields";
import { Mark } from "./icons";
import { Icon } from "@/components/ui/Icon";
import { MIN_SECONDS, clampSeconds, isVideo, mediaUrl } from "./project";
import { Scrub } from "./Scrub";
import { frameAt, type Strips } from "./strip";

const options = <K extends string>(o: Record<K, string>) => (Object.keys(o) as K[]).map((value) => ({ value, label: o[value] }));
const within = (v: number, max: number) => round1(Math.min(max, Math.max(0, v)));

/** 장면에서 화면만 바꿀 때 같이 바뀌는 것. 자막 · 길이 · 차례 · 음악은 그대로 */
export type Shot = Pick<Cut, "source" | "from" | "frame" | "volume" | "reason" | "again">;
export const shotOf = (c: Cut): Shot => ({ source: c.source, from: c.from, frame: c.frame, volume: c.volume, reason: c.reason, again: c.again });
export const sameShot = (a: Shot, b: Shot) => a.source === b.source && a.from === b.from;
export function shotFor(cut: Cut, v: Pick<Swap, "source" | "from" | "label">, sources: readonly Source[]): Shot {
  const s = sources.find((x) => x.id === v.source);
  return { source: v.source, from: v.from, frame: s ? frameFor(s, cut.frame.view === "fill" ? "close" : "whole") : cut.frame, volume: s?.hasSound ? cut.volume || 1 : 0, reason: `교체한 장면 · ${v.label}`, again: undefined };
}

type SwapProps = { project: string; index: number; cut: Cut; edit: EditPlan; sources: readonly Source[]; strips: Strips; before: Shot; after: Shot | null; side: "before" | "after"; /** 넣어 본 화면으로 이미 바꿈 */ done: boolean; onTry: (s: Shot) => void; onSide: (side: "before" | "after") => void; onSwap: () => void; onGet: () => void; onClose: () => void };
/** 화면 교체: 고른 원본이 같은 자리 · 같은 길이로 큰 화면에 바로 들어가 재생된다 */
export function SwapTool({ project, index, cut, edit, sources, strips, before, after, side, done, onTry, onSide, onSwap, onGet, onClose }: SwapProps) {
  const base = { ...edit, cuts: edit.cuts.map((c, i) => (i === index ? { ...c, ...before } : c)) };
  const list = swapsFor(base, index, sources);
  const sourceOf = (id: string) => sources.find((s) => s.id === id);
  const pic = (s: Pick<Shot, "source" | "from">) => (isVideo(s.source) ? frameAt(strips, sourceOf(s.source), s.from + cut.seconds / 2) : mediaUrl(project, s.source));
  const film = after && sourceOf(after.source);
  return (
    <Panel
      title="화면 교체"
      sub={`장면 ${index + 1}`}
      onClose={onClose}
      foot={
        <Go className="w-full" disabled={!after || done} onClick={onSwap}>
          {done ? "교체됨" : "이 장면만 교체"}
        </Go>
      }
    >
      <div role="radiogroup" aria-label="교체 전후" className="grid grid-cols-2 gap-3">
        {(["before", "after"] as const).map((k) => {
          const shot = k === "before" ? before : after;
          return (
            <button key={k} type="button" role="radio" aria-checked={side === k} disabled={!shot} onClick={() => onSide(k)} className="press group text-left disabled:opacity-60">
              <span className={cn("relative block h-40 overflow-hidden rounded-btn bg-line-soft", side === k && shot && "ring-3 ring-brand-500")}>
                {shot && <img src={pic(shot)} alt="" className="h-full w-full object-cover" />}
                {shot && <Mark name="play" className="absolute right-2 bottom-2 h-6 w-6 rounded-full bg-ink/70 p-1 text-white" />}
              </span>
              <span className={cn("mt-1 block text-sm", side === k ? "font-bold" : "text-body")}>{k === "before" ? "교체 전" : "교체 후"}</span>
            </button>
          );
        })}
      </div>
      {film?.kind === "video" && after && <Scrub label="교체할 구간" strip={strips.get(film.id)} length={film.length} at={after.from} onAt={(at) => onTry({ ...after, from: round1(Math.max(0, Math.min(at, film.length - Math.min(cut.seconds, film.length)))) })} />}
      <ul aria-label="교체할 원본" className="grid grid-cols-3 gap-2">
        {list.map((v) => {
          const on = after?.source === v.source && (!isVideo(v.source) || Math.abs(after.from - v.from) < 0.05);
          return (
            <li key={v.key}>
              <button type="button" aria-pressed={on} aria-label={`${v.label} 넣어 보기`} title={v.label} onClick={() => onTry(shotFor({ ...cut, ...before }, v, sources))} className="press block w-full text-left">
                <img src={pic(v)} alt="" className={cn("h-32 w-full rounded-btn bg-ink object-cover", on && "ring-3 ring-ink")} />
                <span className="mt-1 block truncate text-xs text-muted tabular-nums">{v.used !== null ? `장면 ${v.used + 1}에서 사용 중` : isVideo(v.source) ? `${v.from}초부터` : "사진"}</span>
              </button>
            </li>
          );
        })}
        <li>
          <button type="button" onClick={onGet} className="press flex h-32 w-full flex-col items-center justify-center gap-1 rounded-btn bg-subtle text-sm font-semibold hover:bg-line-soft">
            <Icon name="plus" />
            가져오기
          </button>
        </li>
      </ul>
    </Panel>
  );
}

const SIZE = options({ huge: "아주 크게", big: "크게", mid: "보통", small: "작게" });
const PLACE = options({ top: "위", center: "가운데", bottom: "아래" });
const LOOK = options({ plain: "없음", shade: "어두운 그림자", box: "검은 상자", outline: "검은 테두리" });
const INK = options({ light: "흰색", dark: "검은색", accent: "강조 색" });
const NEW: CutText = { text: "", size: "mid", place: "bottom", look: "shade", ink: "light", from: 0, to: null };

type TextProps = { index: number; cut: Cut; line: number; onLine: (n: number) => void; onChange: (part: Partial<Cut>, key?: string) => void; /** 손으로 고친 자막. fact = 거래 조건에서 온 것이면 그 칸 */ onOwn: (n: number, text: string, fact: FactKey | undefined) => void; onDrop: (n: number) => void; onClose: () => void };
export function TextTool({ index, cut, line, onLine, onChange, onOwn, onDrop, onClose }: TextProps) {
  const n = Math.min(line, cut.texts.length - 1);
  const x: CutText | undefined = cut.texts[n];
  const set = (part: Partial<CutText>, key?: string) => onChange({ texts: cut.texts.map((o, i) => (i === n ? { ...o, ...part } : o)) }, key);
  const add = () => {
    onChange({ texts: [...cut.texts, NEW] });
    onLine(cut.texts.length);
    setTimeout(() => document.getElementById(`caption-${cut.texts.length}`)?.focus(), 30);
  };
  return (
    <Panel title="자막" sub={`장면 ${index + 1}`} onClose={onClose}>
      <ul className="space-y-2">
        {cut.texts.map((o, i) => (
          <li key={i} className="flex items-center gap-1">
            <Input id={`caption-${i}`} aria-label={`자막 ${i + 1}`} value={o.text} maxLength={40} onFocus={() => onLine(i)} onChange={(e) => onOwn(i, e.target.value, o.fact)} className={cn("min-w-0 flex-1", cut.texts.length > 1 && i === n && "border-brand-500!")} />
            <Plain className="text-danger" aria-label={`자막 ${i + 1} 삭제`} onClick={() => onDrop(i)}>
              자막 삭제
            </Plain>
          </li>
        ))}
      </ul>
      {cut.texts.length < 4 && (
        <Plain className="-ml-3" onClick={add}>
          <Icon name="plus" className="h-4 w-4" />
          자막 추가
        </Plain>
      )}
      {x && (
        <div className="space-y-4 border-t border-line-soft pt-4">
          <div role="radiogroup" aria-label="자막 위치" className="grid grid-cols-3 gap-1.5">
            {PLACE.map((o) => (
              <button key={o.value} type="button" role="radio" aria-checked={x.place === o.value} onClick={() => set({ place: o.value })} className={cn("press relative h-16 rounded-btn text-sm font-semibold", x.place === o.value ? "bg-ink text-white" : "bg-subtle hover:bg-line-soft")}>
                <span aria-hidden className={cn("absolute left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-current opacity-50", o.value === "top" ? "top-2" : "bottom-2", o.value === "center" && "hidden")} />
                {o.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="크기" htmlFor="text-size">
              <Select id="text-size" value={x.size} options={SIZE} onChange={(e) => set({ size: e.target.value as CutText["size"] })} />
            </FormField>
            <FormField label="글꼴" htmlFor="text-font">
              <Select id="text-font" value={x.font ?? "gothic"} options={options(TEXT_FONTS)} onChange={(e) => set({ font: e.target.value as TextFont })} />
            </FormField>
            <FormField label="글자색" htmlFor="text-ink">
              <Select id="text-ink" value={x.ink} options={INK} onChange={(e) => set({ ink: e.target.value as CutText["ink"] })} />
            </FormField>
            <FormField label="글자 뒤" htmlFor="text-look">
              <Select id="text-look" value={x.look} options={LOOK} onChange={(e) => set({ look: e.target.value as CutText["look"] })} />
            </FormField>
            <FormField label="나타날 때(초)" htmlFor="text-from">
              <Input id="text-from" type="number" min={0} max={cut.seconds} step={0.1} value={x.from} onChange={(e) => set({ from: within(Number(e.target.value) || 0, cut.seconds) }, `from-${cut.id}-${n}`)} />
            </FormField>
            <FormField label="사라질 때(초)" htmlFor="text-to">
              <Input id="text-to" type="number" min={0} max={cut.seconds} step={0.1} value={x.to ?? cut.seconds} onChange={(e) => set({ to: Number(e.target.value) >= cut.seconds ? null : Math.max(x.from, within(Number(e.target.value) || 0, cut.seconds)) }, `to-${cut.id}-${n}`)} />
            </FormField>
          </div>
        </div>
      )}
    </Panel>
  );
}

type TimeProps = { index: number; cut: Cut; edit: EditPlan; source: Source | undefined; strips: Strips; onChange: (part: Partial<Cut>, key?: string) => void; onClose: () => void };
export function TimeTool({ index, cut, edit, source: s, strips, onChange, onClose }: TimeProps) {
  const long = s?.length ?? 0;
  const set = (seconds: number) => onChange({ seconds: clampSeconds(cut, seconds, long) }, `seconds-${cut.id}`);
  return (
    <Panel title="길이" sub={`장면 ${index + 1}`} onClose={onClose}>
      <div className="flex items-center gap-2">
        <IconButton label="0.1초 짧게" className="border border-line" disabled={cut.seconds <= MIN_SECONDS} onClick={() => set(cut.seconds - 0.1)}>
          −
        </IconButton>
        <Input aria-label="장면 길이(초)" type="number" min={MIN_SECONDS} step={0.1} value={cut.seconds} onChange={(e) => set(Number(e.target.value) || 0)} className="text-center tabular-nums" />
        <IconButton label="0.1초 길게" className="border border-line" onClick={() => set(cut.seconds + 0.1)}>
          <Icon name="plus" className="h-4 w-4" />
        </IconButton>
      </div>
      {s && long > 0 && (
        <FormField label="원본에서 시작할 때">
          <Scrub label="원본에서 시작할 때" strip={strips.get(s.id)} length={long} at={cut.from} onAt={(at) => onChange({ from: round1(Math.max(0, Math.min(at, long - Math.min(cut.seconds, long)))) }, `cut-from-${cut.id}`)}>
            {usedIn(edit, s.id, long).map((u) => (
              <span key={u.index} className={cn("pointer-events-none absolute inset-y-0 border-2 text-xs font-bold text-white", u.index === index ? "border-brand-500 bg-brand-500/30" : "border-white bg-white/25")} style={{ left: `${(u.from / long) * 100}%`, width: `${(Math.max(0.2, u.to - u.from) / long) * 100}%` }}>
                {u.index + 1}
              </span>
            ))}
          </Scrub>
        </FormField>
      )}
    </Panel>
  );
}

const VIEW = { fill: "화면 가득", whole: "사진 전체", band: "가운데 띠" } as const;
const MOTION = options({ none: "없음", in: "천천히 확대", out: "천천히 축소" });
type FrameProps = { index: number; cut: Cut; source: Source | undefined; onChange: (part: Partial<Cut>, key?: string) => void; onClose: () => void };
export function FrameTool({ index, cut, source: s, onChange, onClose }: FrameProps) {
  const frame = (part: Partial<Cut["frame"]>, key?: string) => onChange({ frame: { ...cut.frame, ...part } }, key);
  return (
    <Panel title="구도" sub={`장면 ${index + 1}`} onClose={onClose}>
      <div role="radiogroup" aria-label="화면 채우기" className="grid grid-cols-3 gap-1.5">
        {(Object.keys(VIEW) as (keyof typeof VIEW)[]).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={cut.frame.view === v} onClick={() => frame({ view: v })} className={cn("press flex h-24 flex-col items-center justify-center gap-2 rounded-btn text-sm font-semibold", cut.frame.view === v ? "bg-ink text-white" : "bg-subtle hover:bg-line-soft")}>
            <span aria-hidden className="flex h-11 w-6 items-center rounded-[3px] border border-current">
              <span className={cn("w-full bg-current opacity-50", v === "fill" ? "h-full" : v === "whole" ? "h-4" : "h-6")} />
            </span>
            {VIEW[v]}
          </button>
        ))}
      </div>
      <Slide label="확대" min={1} max={3} value={cut.frame.zoom} show={`${Math.round(cut.frame.zoom * 100)}%`} onChange={(zoom) => frame({ zoom }, `zoom-${cut.id}`)} />
      <Slide label="가로 위치" value={cut.frame.x} show={`${Math.round(cut.frame.x * 100)}%`} onChange={(v) => frame({ x: v }, `x-${cut.id}`)} />
      <Slide label="세로 위치" value={cut.frame.y} show={`${Math.round(cut.frame.y * 100)}%`} onChange={(v) => frame({ y: v }, `y-${cut.id}`)} />
      {s?.kind === "photo" && (
        <FormField label="움직임" htmlFor="cut-motion">
          <Select id="cut-motion" value={cut.motion} options={MOTION} onChange={(e) => onChange({ motion: e.target.value as Cut["motion"] })} />
        </FormField>
      )}
    </Panel>
  );
}

type SoundProps = { index: number; cut: Cut; source: Source | undefined; onChange: (part: Partial<Cut>, key?: string) => void; onClose: () => void };
export function SoundTool({ index, cut, source: s, onChange, onClose }: SoundProps) {
  const [last] = useState(cut.volume || 1);
  return (
    <Panel title="촬영 소리" sub={`장면 ${index + 1}`} onClose={onClose}>
      {s?.hasSound ? (
        <>
          <Slide label="소리 크기" step={0.05} value={cut.volume} show={`${Math.round(cut.volume * 100)}%`} onChange={(volume) => onChange({ volume }, `volume-${cut.id}`)} />
          <Plain className="-ml-3" onClick={() => onChange({ volume: cut.volume ? 0 : last })}>
            {cut.volume ? "소리 끄기" : "소리 켜기"}
          </Plain>
        </>
      ) : (
        <p className="text-sm text-muted">{s?.kind === "photo" ? "사진이라 소리 없음" : "원본에 소리 없음"}</p>
      )}
    </Panel>
  );
}
