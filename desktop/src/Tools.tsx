import { useState } from "react";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { TEXT_FONTS, floor1, round1, type Cut, type CutText, type EditPlan, type FactKey, type TextFont, type Tone } from "@/lib/reels/edit";
import { frameFor, seenAt, type Source } from "@/lib/reels/source";
import { matchTone } from "@/lib/reels/tone";
import { swapsFor, usedIn, type Swap } from "@/lib/reels/views";
import { cn } from "@/lib/utils/cn";
import { Go, IconButton, Panel, Plain } from "./controls";
import { Slide } from "./fields";
import { Mark } from "./icons";
import { Icon } from "@/components/ui/Icon";
import { MIN_SECONDS, clampSeconds, isVideo, mediaUrl } from "./project";
import { Scrub } from "./Scrub";
import { useFrames, type Frames } from "./frames";
import { Pic } from "./Pic";
import { Wave, useWaves } from "./waves";

const options = <K extends string>(o: Record<K, string>) => (Object.keys(o) as K[]).map((value) => ({ value, label: o[value] }));
const within = (v: number, max: number) => round1(Math.min(max, Math.max(0, v)));

/** 장면에서 화면만 바꿀 때 같이 바뀌는 것. 자막 · 차례 · 음악은 그대로, 길이는 이어지는 화면이 모자랄 때만 줄인다 */
export type Shot = Pick<Cut, "source" | "from" | "seconds" | "frame" | "volume" | "reason" | "again" | "tone">;
export const shotOf = (c: Cut): Shot => ({ source: c.source, from: c.from, seconds: c.seconds, frame: c.frame, volume: c.volume, reason: c.reason, again: c.again, tone: c.tone });
export const sameShot = (a: Shot, b: Shot) => a.source === b.source && a.from === b.from && a.seconds === b.seconds;
export function shotFor(cut: Cut, v: Pick<Swap, "source" | "from" | "seconds" | "label">, sources: readonly Source[]): Shot {
  const s = sources.find((x) => x.id === v.source);
  return { source: v.source, from: v.from, seconds: v.seconds, frame: s ? frameFor(seenAt(s, v.from), cut.frame.view === "fill" ? "close" : "whole") : cut.frame, volume: s?.hasSound ? cut.volume || 1 : 0, reason: `교체한 장면 · ${v.label}`, again: undefined, tone: undefined };
}
const spanText = (from: number, seconds: number) => `${from.toFixed(1)}~${(from + seconds).toFixed(1)}초`;

type SwapProps = { project: string; index: number; cut: Cut; edit: EditPlan; sources: readonly Source[]; frames: Frames; before: Shot; after: Shot | null; side: "before" | "after"; /** 장면이 시작하고 지난 초 (재생 위치) */ local: number; /** 넣어 본 화면으로 이미 바꿈 */ done: boolean; onTry: (s: Shot) => void; onSide: (side: "before" | "after") => void; onSwap: () => void; onGet: () => void; onClose: () => void };
/** 화면 교체: 고른 원본이 같은 자리에서 큰 화면에 바로 들어가 재생된다. 교체를 누르기 전에는 편집이 바뀌지 않는다 */
export function SwapTool({ project, index, cut, edit, sources, frames, before, after, side, local, done, onTry, onSide, onSwap, onGet, onClose }: SwapProps) {
  const base = { ...edit, cuts: edit.cuts.map((c, i) => (i === index ? { ...c, ...before } : c)) };
  const list = swapsFor(base, index, sources);
  const sourceOf = (id: string) => sources.find((s) => s.id === id);
  const spot = (s: Pick<Shot, "source" | "from" | "seconds">) => ({ source: s.source, at: s.from + s.seconds / 2 });
  const get = useFrames(frames, [before, ...(after ? [after] : []), ...list].map(spot));
  const film = after && sourceOf(after.source);
  const heard = (s: Shot) => Boolean(sourceOf(s.source)?.hasSound) && s.volume > 0;
  const shorter = after !== null && after.seconds < before.seconds;
  return (
    <Panel
      title="화면 교체"
      sub={`장면 ${index + 1}`}
      onClose={onClose}
      foot={
        <Go className="w-full" disabled={!after || done} onClick={onSwap}>
          {done ? "교체됨" : shorter ? `${after.seconds}초로 줄여 교체` : "이 장면만 교체"}
        </Go>
      }
    >
      <div role="radiogroup" aria-label="교체 전후" className="grid grid-cols-2 gap-3">
        {(["before", "after"] as const).map((k) => {
          const shot = k === "before" ? before : after;
          return (
            <button key={k} type="button" role="radio" aria-checked={side === k} disabled={!shot} onClick={() => onSide(k)} className="press group text-left disabled:opacity-60">
              <span className={cn("relative grid h-44 place-items-center overflow-hidden rounded-btn bg-line-soft", side === k && shot && "ring-3 ring-brand-500")}>
                {shot && <Pic project={project} source={sourceOf(shot.source)} view={shot.frame} frame={get(spot(shot))} className="h-full" />}
                {shot && <Mark name="play" className="absolute right-2 bottom-2 h-6 w-6 rounded-full bg-ink/70 p-1 text-white" />}
              </span>
              <span className={cn("mt-1 block text-sm", side === k ? "font-bold" : "text-body")}>{k === "before" ? "교체 전" : "교체 후"}</span>
              <span className="block text-xs text-muted tabular-nums">{!shot ? "후보 선택 전" : isVideo(shot.source) ? `원본 ${spanText(shot.from, shot.seconds)}` : "사진"}</span>
            </button>
          );
        })}
      </div>
      {after && film?.kind === "video" && (
        <div>
          <Scrub label="교체할 구간의 시작" frames={frames} source={film} at={after.from} playing={side === "after" ? Math.min(film.length, after.from + local) : null} ranges={[{ from: after.from, to: after.from + after.seconds, mine: true }, ...usedIn({ cuts: base.cuts.filter((_, i) => i !== index) }, film.id, film.length).map((u) => ({ from: u.from, to: u.to, label: String(u.index >= index ? u.index + 2 : u.index + 1) }))]} onAt={(at) => onTry({ ...after, seconds: Math.min(before.seconds, floor1(film.length)), from: round1(Math.max(0, Math.min(at, film.length - Math.min(before.seconds, film.length)))) })} />
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-sm tabular-nums">
            <dt className="text-muted">사용 구간</dt>
            <dd>
              {spanText(after.from, after.seconds)} <span className="text-muted">({after.seconds.toFixed(1)}초)</span>
            </dd>
            <dt className="text-muted">원본 재생 위치</dt>
            <dd>
              {(side === "after" ? Math.min(film.length, after.from + local) : after.from).toFixed(1)}초 <span className="text-muted">/ 전체 {film.length.toFixed(1)}초</span>
            </dd>
          </dl>
        </div>
      )}
      {after && (
        <ul aria-label="같이 바뀌는 것" className="space-y-1 text-sm">
          {shorter && (
            <li className="font-semibold text-danger">
              장면 길이 {before.seconds}초 → {after.seconds}초 <span className="font-normal">· 이어지는 화면 부족</span>
            </li>
          )}
          <li>
            촬영 소리 {heard(before) ? "있음" : "없음"} → {heard(after) ? "있음" : "없음"}
          </li>
        </ul>
      )}
      <ul aria-label="교체할 원본" className="grid grid-cols-3 gap-x-2 gap-y-3">
        {list.map((v) => {
          const on = after?.source === v.source && (!isVideo(v.source) || Math.abs(after.from - v.from) < 0.05);
          const usedCut = v.used === null ? null : base.cuts[v.used];
          const s = sourceOf(v.source);
          return (
            <li key={v.key}>
              <button type="button" aria-pressed={on} aria-label={`${v.label} 넣어 보기`} title={v.label} onClick={() => onTry(shotFor({ ...cut, ...before }, v, sources))} className="press block w-full text-left">
                <span className={cn("grid h-32 place-items-center overflow-hidden rounded-btn bg-line-soft", on && "ring-3 ring-ink")}>
                  <Pic project={project} source={s} view={s ? frameFor(seenAt(s, v.from), before.frame.view === "fill" ? "close" : "whole") : before.frame} frame={get(spot(v))} className="h-full" />
                </span>
                <span className="mt-1 block text-xs tabular-nums">{isVideo(v.source) ? spanText(v.from, v.seconds) : "사진"}</span>
                {v.used !== null && (
                  <span className="block text-xs text-muted tabular-nums">
                    장면 {v.used + 1}에서 사용 중{usedCut && isVideo(v.source) && ` · ${spanText(usedCut.from, usedCut.seconds)}`}
                  </span>
                )}
                {v.like !== null && <span className="block text-xs text-muted">장면 {v.like + 1}과 비슷한 구도</span>}
                {(v.flaws.length > 0 || v.seconds < before.seconds) && <span className="block text-xs text-danger">{[...v.flaws, v.seconds < before.seconds && `${v.seconds}초까지`].filter(Boolean).join(" · ")}</span>}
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

type TextProps = { /** 앱 버튼이 가리는 자리를 큰 화면에 표시 */ guide: boolean; onGuide: (on: boolean) => void; index: number; cut: Cut; line: number; onLine: (n: number) => void; onChange: (part: Partial<Cut>, key?: string) => void; /** 손으로 고친 자막. fact = 거래 조건에서 온 것이면 그 칸 */ onOwn: (n: number, text: string, fact: FactKey | undefined) => void; onDrop: (n: number) => void; onClose: () => void };
export function TextTool({ guide, onGuide, index, cut, line, onLine, onChange, onOwn, onDrop, onClose }: TextProps) {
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
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={guide} onChange={(e) => onGuide(e.target.checked)} className="h-4 w-4 accent-ink" />
        앱 버튼에 가리는 자리 표시
      </label>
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

type TimeProps = { index: number; cut: Cut; edit: EditPlan; source: Source | undefined; frames: Frames; onChange: (part: Partial<Cut>, key?: string) => void; onClose: () => void };
export function TimeTool({ index, cut, edit, source: s, frames, onChange, onClose }: TimeProps) {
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
          <Scrub label="원본에서 시작할 때" frames={frames} source={s} at={cut.from} ranges={usedIn(edit, s.id, long).map((u) => ({ from: u.from, to: u.to, label: String(u.index + 1), mine: u.index === index }))} onAt={(at) => onChange({ from: round1(Math.max(0, Math.min(at, long - Math.min(cut.seconds, long)))) }, `cut-from-${cut.id}`)} />
          <p className="mt-2 text-sm tabular-nums">
            원본 {spanText(cut.from, cut.seconds)} <span className="text-muted">/ 전체 {long.toFixed(1)}초</span>
          </p>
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
      <p className="text-sm text-muted">큰 화면에서 끌기 · 휠로 확대</p>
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

type SoundProps = { project: string; index: number; cut: Cut; source: Source | undefined; onChange: (part: Partial<Cut>, key?: string) => void; onClose: () => void };
export function SoundTool({ project, index, cut, source: s, onChange, onClose }: SoundProps) {
  const [last] = useState(cut.volume || 1);
  const url = s?.hasSound ? mediaUrl(project, s.id) : "";
  const waves = useWaves(url ? [url] : []);
  return (
    <Panel title="촬영 소리" sub={`장면 ${index + 1}`} onClose={onClose}>
      {s?.hasSound ? (
        <>
          <div className="h-16 rounded-btn bg-subtle text-body">
            <Wave wave={waves.get(url)} from={cut.from} seconds={cut.seconds} volume={cut.volume} className="h-full w-full" />
          </div>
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

type ToneProps = { index: number; cut: Cut; /** 바로 앞 장면 */ last: Cut | undefined; project: string; sources: readonly Source[]; frames: Frames; /** 보정 전 화면으로 보는 중 */ raw: boolean; onRaw: (on: boolean) => void; onChange: (part: Partial<Cut>, key?: string) => void; onClose: () => void };
/** 장면 하나의 밝기와 색온도. 원본 파일은 그대로 */
export function ToneTool({ index, cut, last, project, sources, frames, raw, onRaw, onChange, onClose }: ToneProps) {
  const tone = cut.tone ?? { light: 0, warm: 0 };
  const pair = last ? [last, cut] : [cut];
  const spot = (c: Cut) => ({ source: c.source, at: c.from + c.seconds / 2 });
  const get = useFrames(frames, pair.map(spot));
  const srcOf = (c: Cut) => {
    const f = get(spot(c));
    return isVideo(c.source) ? (f && f !== "failed" ? f.src : "") : mediaUrl(project, c.source);
  };
  const set = (part: Partial<Tone>, key?: string) => {
    const next = { ...tone, ...part };
    onChange({ tone: next.light || next.warm ? next : undefined }, key);
  };
  const match = async () => {
    if (!last) return;
    const [before, now] = await Promise.all([last, cut].map((c) => meanOf(srcOf(c))));
    if (before && now) set(matchTone(now, before));
  };
  return (
    <Panel title="색감" sub={`장면 ${index + 1}`} onClose={onClose}>
      {last && (
        <div className="flex items-center gap-3">
          {pair.map((c, i) => (
            <span key={c.id} className="text-xs text-muted">
              <Pic project={project} source={sources.find((s) => s.id === c.source)} view={c.frame} frame={get(spot(c))} className="mb-1 h-28 rounded-print" />
              {i ? `장면 ${index + 1} 원본` : `장면 ${index} 원본`}
            </span>
          ))}
          <Plain className="border border-line" disabled={!pair.every((c) => srcOf(c))} onClick={() => void match()}>
            앞 장면에 맞추기
          </Plain>
        </div>
      )}
      <Slide label="밝기" min={-1} max={1} step={0.05} value={tone.light} show={`${tone.light > 0 ? "+" : ""}${Math.round(tone.light * 100)}`} onChange={(light) => set({ light }, `light-${cut.id}`)} />
      <Slide label="색온도" min={-1} max={1} step={0.05} value={tone.warm} show={tone.warm === 0 ? "0" : `${tone.warm > 0 ? "따뜻하게" : "차갑게"} ${Math.round(Math.abs(tone.warm) * 100)}`} onChange={(warm) => set({ warm }, `warm-${cut.id}`)} />
      <div className="-ml-3 flex">
        <Plain on={raw} aria-pressed={raw} disabled={!cut.tone} onClick={() => onRaw(!raw)}>
          보정 전 보기
        </Plain>
        <Plain disabled={!cut.tone} onClick={() => onChange({ tone: undefined })}>
          원본 색으로
        </Plain>
      </div>
    </Panel>
  );
}
/** 그림 한 장의 평균 색 */
async function meanOf(src: string): Promise<[number, number, number] | null> {
  const el = new Image();
  el.src = src;
  if (!src || !(await el.decode().then(() => true, () => false))) return null;
  const c = document.createElement("canvas");
  [c.width, c.height] = [24, 42];
  const g = c.getContext("2d", { willReadFrequently: true });
  g?.drawImage(el, 0, 0, 24, 42);
  const d = g?.getImageData(0, 0, 24, 42).data;
  if (!d) return null;
  const sum: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k] / (24 * 42);
  return sum;
}
