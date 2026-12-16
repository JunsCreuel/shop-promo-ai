import { useState } from "react";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { TEXT_FONTS, onFrame, sec, type Cut, type CutText, type EditPlan, type FactKey, type Line, type Over, type Sound, type TextFont, type Tone } from "@/lib/reels/edit";
import { MIN_SECONDS, lackOf, retie, startOf, trimCut, type Fit, type LengthOf, type Shot } from "@/lib/reels/lanes";
import { frameFor, seenAt, type Source } from "@/lib/reels/source";
import { matchTone } from "@/lib/reels/tone";
import { swapsFor, usedIn, type Swap } from "@/lib/reels/views";
import { cn } from "@/lib/utils/cn";
import { Go, IconButton, Panel, Plain } from "./controls";
import { Slide } from "./fields";
import { Mark } from "./icons";
import { Icon } from "@/components/ui/Icon";
import { FITS } from "./Film";
import { isVideo, mediaUrl } from "./project";
import { Scrub } from "./Scrub";
import { useFrames, type Frames } from "./frames";
import { Pic } from "./Pic";
import { Wave, useWaves } from "./waves";

const options = <K extends string>(o: Record<K, string>) => (Object.keys(o) as K[]).map((value) => ({ value, label: o[value] }));
const within = (v: number, max: number) => onFrame(Math.min(max, Math.max(0, v)));
/** 한 프레임 */
const STEP = 1 / 30;

/** 고른 후보를 이 장면에 넣어 볼 모습. 길이와 지금 나는 소리는 그대로 두는 것이 기본이다 */
export function shotFor(cut: Cut, v: Pick<Swap, "source" | "from" | "seconds" | "label">, sources: readonly Source[]): Shot {
  const s = sources.find((x) => x.id === v.source);
  // 골라 둔 구간이 짧아도 원본이 길면 앞에서부터 채운다
  const from = s?.kind === "video" && v.seconds < cut.seconds ? onFrame(Math.max(0, Math.min(v.from, s.length - cut.seconds))) : v.from;
  return { source: v.source, from, frame: s ? frameFor(seenAt(s, v.from), cut.frame.view === "fill" ? "close" : "whole") : cut.frame, reason: `교체한 장면 · ${v.label}`, sound: "keep", fit: "hold" };
}
const spanText = (from: number, seconds: number) => `${from.toFixed(1)}~${(from + seconds).toFixed(1)}초`;

type SwapProps = { project: string; index: number; /** 교체하기 전 편집 */ base: EditPlan; sources: readonly Source[]; lengthOf: LengthOf; frames: Frames; after: Shot | null; side: "before" | "after"; /** 장면이 시작하고 지난 초 (재생 위치) */ local: number; /** 넣어 본 화면으로 이미 바꿈 */ done: boolean; /** 소리 줄을 잠갔으면 새 소리로 바꿀 수 없다 */ still: boolean; onTry: (s: Shot) => void; onSet: (part: Partial<Shot>) => void; onSide: (side: "before" | "after") => void; onSwap: () => void; onGet: () => void; onClose: () => void };
/** 화면 교체: 고른 원본이 같은 자리에서 큰 화면에 바로 들어가 재생된다. 교체를 누르기 전에는 편집이 바뀌지 않는다 */
export function SwapTool({ project, index, base, sources, lengthOf, frames, after, side, local, done, still, onTry, onSet, onSide, onSwap, onGet, onClose }: SwapProps) {
  const cut = base.cuts[index];
  const list = swapsFor(base, index, sources);
  const sourceOf = (id: string) => sources.find((s) => s.id === id);
  const spot = (s: Pick<Shot, "source" | "from">) => ({ source: s.source, at: s.from + Math.min(cut.seconds, (lengthOf(s.source) || Infinity) - s.from) / 2 });
  const get = useFrames(frames, [cut, ...(after ? [after] : []), ...list].map(spot));
  const film = after && sourceOf(after.source);
  const lack = after ? lackOf(after, cut.seconds, lengthOf) : 0;
  const least = cut.seconds - lack < MIN_SECONDS;
  // 다음 장면을 늘려 채울 수 있는지 먼저 본다
  const fill = lack && after ? trimCut(base, cut.id, "end", -lack, "keep", lengthOf).short : null;
  // 앞서 교체한 장면은 처음 소리가 소리 줄에 남아 있다
  const heard = (cut.volume > 0 && Boolean(sourceOf(cut.source)?.hasSound)) || Boolean(base.sounds?.some((x) => x.tie === cut.id && x.volume > 0));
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
          const shot = k === "before" ? cut : after;
          return (
            <button key={k} type="button" role="radio" aria-checked={side === k} disabled={!shot} onClick={() => onSide(k)} className="press group text-left disabled:opacity-60">
              <span className={cn("relative grid h-44 place-items-center overflow-hidden rounded-btn bg-line-soft", side === k && shot && "ring-3 ring-brand-500")}>
                {shot && <Pic project={project} source={sourceOf(shot.source)} view={shot.frame} frame={get(spot(shot))} className="h-full" />}
                {shot && <Mark name="play" className="absolute right-2 bottom-2 h-6 w-6 rounded-full bg-ink/70 p-1 text-white" />}
              </span>
              <span className={cn("mt-1 block text-sm", side === k ? "font-bold" : "text-body")}>{k === "before" ? "교체 전" : "교체 후"}</span>
              <span className="block text-xs text-muted tabular-nums">{!shot ? "후보 선택 전" : isVideo(shot.source) ? `원본 ${spanText(shot.from, cut.seconds)}` : "사진"}</span>
            </button>
          );
        })}
      </div>
      {after && film?.kind === "video" && (
        <div>
          <Scrub label="교체할 구간의 시작" frames={frames} source={film} at={after.from} playing={side === "after" ? Math.min(film.length, after.from + local) : null} ranges={[{ from: after.from, to: Math.min(film.length, after.from + cut.seconds), mine: true }, ...usedIn(base, film.id, film.length).filter((u) => u.index !== index).map((u) => ({ from: u.from, to: u.to, label: String(u.index + 1) }))]} onAt={(at) => onTry({ ...after, from: onFrame(Math.max(0, Math.min(at, film.length - Math.min(cut.seconds, film.length)))) })} />
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-sm tabular-nums">
            <dt className="text-muted">사용 구간</dt>
            <dd>
              {spanText(after.from, cut.seconds - lack)} <span className="text-muted">({sec(cut.seconds - lack)}초)</span>
            </dd>
            <dt className="text-muted">원본 재생 위치</dt>
            <dd>
              {(side === "after" ? Math.min(film.length, after.from + local) : after.from).toFixed(1)}초 <span className="text-muted">/ 전체 {film.length.toFixed(1)}초</span>
            </dd>
          </dl>
        </div>
      )}
      {after && lack > 0 && (
        <fieldset disabled={done} className="space-y-1">
          <legend className="mb-1 text-sm font-semibold text-danger">
            원본 {sec(lack)}초 부족 (장면 {sec(cut.seconds)}초)
          </legend>
          <Choice name="fit" on={after.fit === "hold"} onPick={() => onSet({ fit: "hold" })} label={`길이 유지, 마지막 화면 ${sec(lack)}초 멈춤`} />
          <Choice name="fit" on={after.fit === "push"} off={least ? `장면 최소 길이 ${MIN_SECONDS}초` : ""} onPick={() => onSet({ fit: "push" })} label={`${sec(cut.seconds - lack)}초로 줄이고 뒤 장면 당기기`} />
          <Choice name="fit" on={after.fit === "keep"} off={least ? `장면 최소 길이 ${MIN_SECONDS}초` : (fill ?? "")} onPick={() => onSet({ fit: "keep" })} label={`${sec(cut.seconds - lack)}초로 줄이고 다음 장면 늘리기`} />
        </fieldset>
      )}
      {after && film?.hasSound && (
        <fieldset disabled={done} className="space-y-1">
          <legend className="mb-1 text-sm font-semibold">소리</legend>
          <Choice name="sound" on={after.sound === "keep"} onPick={() => onSet({ sound: "keep" })} label={heard ? "지금 소리 유지" : "지금처럼 촬영 소리 없음"} />
          <Choice name="sound" on={after.sound === "new"} off={still ? "소리 줄 잠금" : ""} onPick={() => onSet({ sound: "new" })} label="새 원본의 촬영 소리로 변경" />
        </fieldset>
      )}
      <ul aria-label="교체할 원본" className="grid grid-cols-3 gap-x-2 gap-y-3">
        {list.map((v) => {
          const on = after?.source === v.source && (!isVideo(v.source) || Math.abs(after.from - shotFor(cut, v, sources).from) < 0.05);
          const usedCut = v.used === null ? null : base.cuts[v.used];
          const s = sourceOf(v.source);
          return (
            <li key={v.key}>
              <button type="button" aria-pressed={on} aria-label={`${v.label} 넣어 보기`} title={v.label} onClick={() => onTry(shotFor(cut, v, sources))} className="press block w-full text-left">
                <span className={cn("grid h-32 place-items-center overflow-hidden rounded-btn bg-line-soft", on && "ring-3 ring-ink")}>
                  <Pic project={project} source={s} view={s ? frameFor(seenAt(s, v.from), cut.frame.view === "fill" ? "close" : "whole") : cut.frame} frame={get(spot(v))} className="h-full" />
                </span>
                <span className="mt-1 block text-xs tabular-nums">{isVideo(v.source) ? spanText(v.from, v.seconds) : "사진"}</span>
                {v.used !== null && (
                  <span className="block text-xs text-muted tabular-nums">
                    장면 {v.used + 1}에서 사용 중{usedCut && isVideo(v.source) && ` · ${spanText(usedCut.from, usedCut.seconds)}`}
                  </span>
                )}
                {v.like !== null && <span className="block text-xs text-muted">장면 {v.like + 1}과 비슷한 구도</span>}
                {(v.flaws.length > 0 || v.seconds < cut.seconds) && <span className="block text-xs text-danger">{[...v.flaws, v.seconds < cut.seconds && `${sec(v.seconds)}초까지`].filter(Boolean).join(" · ")}</span>}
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

/** 하나만 고르는 줄. 고를 수 없으면 까닭을 같이 보인다 */
function Choice({ name, on, off = "", label, onPick }: { name: string; on: boolean; off?: string; label: string; onPick: () => void }) {
  return (
    <label className={cn("flex min-h-8 items-center gap-2 text-sm", off && "text-muted")}>
      <input type="radio" name={name} checked={on} disabled={Boolean(off)} onChange={onPick} className="h-4 w-4 shrink-0 accent-ink" />
      <span>
        {label}
        {off && <span className="block text-xs">{off}</span>}
      </span>
    </label>
  );
}

const SIZE = options({ huge: "아주 크게", big: "크게", mid: "보통", small: "작게" });
const PLACE = options({ top: "위", center: "가운데", bottom: "아래" });
const LOOK = options({ plain: "없음", shade: "어두운 그림자", box: "검은 상자", outline: "검은 테두리" });
const INK = options({ light: "흰색", dark: "검은색", accent: "강조 색" });
const NEW: CutText = { text: "", size: "mid", place: "bottom", look: "shade", ink: "light", from: 0, to: null };

/** 자막의 자리와 모양 */
function TextStyle({ x, onSet }: { x: Pick<CutText, "place" | "size" | "font" | "ink" | "look">; onSet: (part: Partial<Pick<CutText, "place" | "size" | "font" | "ink" | "look">>) => void }) {
  return (
    <>
      <div role="radiogroup" aria-label="자막 위치" className="grid grid-cols-3 gap-1.5">
        {PLACE.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={x.place === o.value} onClick={() => onSet({ place: o.value })} className={cn("press relative h-16 rounded-btn text-sm font-semibold", x.place === o.value ? "bg-ink text-white" : "bg-subtle hover:bg-line-soft")}>
            <span aria-hidden className={cn("absolute left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-current opacity-50", o.value === "top" ? "top-2" : "bottom-2", o.value === "center" && "hidden")} />
            {o.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="크기" htmlFor="text-size">
          <Select id="text-size" value={x.size} options={SIZE} onChange={(e) => onSet({ size: e.target.value as CutText["size"] })} />
        </FormField>
        <FormField label="글꼴" htmlFor="text-font">
          <Select id="text-font" value={x.font ?? "gothic"} options={options(TEXT_FONTS)} onChange={(e) => onSet({ font: e.target.value as TextFont })} />
        </FormField>
        <FormField label="글자색" htmlFor="text-ink">
          <Select id="text-ink" value={x.ink} options={INK} onChange={(e) => onSet({ ink: e.target.value as CutText["ink"] })} />
        </FormField>
        <FormField label="글자 뒤" htmlFor="text-look">
          <Select id="text-look" value={x.look} options={LOOK} onChange={(e) => onSet({ look: e.target.value as CutText["look"] })} />
        </FormField>
      </div>
    </>
  );
}
/** 장면을 옮길 때 같이 갈지, 영상의 그 시각에 남을지 */
const Anchor = ({ tied, index, onTied }: { tied: boolean; /** 연결하는 장면 */ index: number; onTied: (tied: boolean) => void }) => (
  <fieldset>
    <legend className="mb-1 text-sm font-semibold">기준</legend>
    <Choice name="anchor" on={tied} onPick={() => onTied(true)} label={`장면 ${index + 1}에 연결`} />
    <Choice name="anchor" on={!tied} onPick={() => onTied(false)} label="영상 시각에 고정" />
  </fieldset>
);
/** 초 하나. 화살표는 한 프레임씩, 적은 값은 Enter 나 칸을 떠날 때 넣는다 */
function SecondsInput({ value, min = 0, max = Infinity, onSet, ...rest }: { id?: string; "aria-label"?: string; value: number; min?: number; max?: number; onSet: (v: number) => void; className?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const set = (v: number) => {
    setDraft(null);
    const next = onFrame(Math.max(min, Math.min(max, v)));
    if (Math.abs(next - value) > 1e-6) onSet(next);
  };
  return (
    <Input
      {...rest}
      inputMode="decimal"
      value={draft ?? sec(value)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== null && (Number.isFinite(Number(draft)) && draft.trim() ? set(Number(draft)) : setDraft(null))}
      onKeyDown={(e) => {
        if (e.key === "Enter") return e.currentTarget.blur();
        const by = e.key === "ArrowUp" ? STEP : e.key === "ArrowDown" ? -STEP : 0;
        if (!by) return;
        e.preventDefault();
        set(value + by);
      }}
      className={cn("tabular-nums", rest.className)}
    />
  );
}
const Seconds = ({ label, id, ...rest }: { id: string; label: string; value: number; min?: number; max?: number; onSet: (v: number) => void }) => (
  <FormField label={label} htmlFor={id}>
    <SecondsInput id={id} {...rest} />
  </FormField>
);

type TextProps = { onFree: () => void;  /** 앱 버튼이 가리는 자리를 큰 화면에 표시 */ guide: boolean; onGuide: (on: boolean) => void; index: number; cut: Cut; line: number; onLine: (n: number) => void; onChange: (part: Partial<Cut>, key?: string) => void; /** 손으로 고친 자막. fact = 거래 조건에서 온 것이면 그 칸 */ onOwn: (n: number, text: string, fact: FactKey | undefined) => void; onDrop: (n: number) => void; onClose: () => void };
export function TextTool({ onFree, guide, onGuide, index, cut, line, onLine, onChange, onOwn, onDrop, onClose }: TextProps) {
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
          <TextStyle x={x} onSet={set} />
          <div className="grid grid-cols-2 gap-3">
            <Seconds id="text-from" label="나타날 때(초)" value={x.from} max={cut.seconds} onSet={(v) => set({ from: v }, `from-${cut.id}-${n}`)} />
            <Seconds id="text-to" label="사라질 때(초)" value={x.to ?? cut.seconds} max={cut.seconds} onSet={(v) => set({ to: v >= cut.seconds - 1e-6 ? null : Math.max(x.from, v) }, `to-${cut.id}-${n}`)} />
          </div>
          <Anchor tied index={index} onTied={(tied) => tied || onFree()} />
        </div>
      )}
    </Panel>
  );
}

type LineProps = { line: Line; index: number; guide: boolean; onGuide: (on: boolean) => void; onSet: (part: Partial<Line>, key?: string) => void; onTie: () => void; onDrop: () => void; onClose: () => void };
/** 영상 시각에 고정한 자막. 장면 여럿에 걸칠 수 있다 */
export function LineTool({ line: x, index, guide, onGuide, onSet, onTie, onDrop, onClose }: LineProps) {
  return (
    <Panel title="자막" sub="영상 시각에 고정" onClose={onClose}>
      <div className="flex items-center gap-1">
        <Input id="line-text" aria-label="자막" value={x.text} maxLength={40} onChange={(e) => onSet({ text: e.target.value, fact: undefined }, `line-${x.id}`)} className="min-w-0 flex-1" />
        <Plain className="text-danger" onClick={onDrop}>
          자막 삭제
        </Plain>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={guide} onChange={(e) => onGuide(e.target.checked)} className="h-4 w-4 accent-ink" />
        앱 버튼에 가리는 자리 표시
      </label>
      <div className="space-y-4 border-t border-line-soft pt-4">
        <TextStyle x={x} onSet={onSet} />
        <div className="grid grid-cols-2 gap-3">
          <Seconds id="text-from" label="나타날 때(초)" value={x.start} onSet={(v) => onSet({ start: v, seconds: onFrame(Math.max(STEP, x.start + x.seconds - v)) }, `from-${x.id}`)} />
          <Seconds id="text-to" label="사라질 때(초)" value={x.start + x.seconds} onSet={(v) => onSet({ seconds: onFrame(Math.max(STEP, v - x.start)) }, `to-${x.id}`)} />
        </div>
        <Anchor tied={false} index={index} onTied={(tied) => tied && onTie()} />
      </div>
    </Panel>
  );
}

/** 작은 그림에 보이는 그 부분(원본 가운데)이 들어가게 */
export function overSpot(s: Source, seconds: number): Pick<Over, "source" | "from" | "frame"> {
  const from = onFrame(Math.max(0, (s.length - seconds) / 2));
  return { source: s.id, from, frame: frameFor(seenAt(s, from), "close") };
}

type OverProps = { project: string; over: Over; index: number; edit: EditPlan; sources: readonly Source[]; frames: Frames; onSet: (part: Partial<Over>, key?: string) => void; onDrop: () => void; onGet: () => void; onClose: () => void };
/** 소리는 그대로 두고 화면만 덮는 조각 */
export function OverTool({ project, over: x, index, edit, sources, frames, onSet, onDrop, onGet, onClose }: OverProps) {
  const s = sources.find((o) => o.id === x.source);
  const start = startOf(edit, x);
  const list = sources.filter((o) => !o.off || o.id === x.source);
  const middle = (o: Source) => ({ source: o.id, at: o.length / 2 });
  const get = useFrames(frames, list.map(middle));
  const room = s?.length ? onFrame(s.length - x.from) : undefined;
  return (
    <Panel title="덮는 화면" sub={`${sec(start)}~${sec(start + x.seconds)}초`} onClose={onClose}>
      <ul aria-label="덮을 원본" className="grid grid-cols-4 gap-2">
        {list.map((o) => (
          <li key={o.id}>
            <button type="button" aria-pressed={o.id === x.source} aria-label={o.shows || o.name} onClick={() => onSet({ ...overSpot(o, x.seconds), ...(o.length ? { seconds: Math.min(x.seconds, onFrame(o.length)) } : {}) })} className={cn("press block h-24 w-full overflow-hidden rounded-btn bg-line-soft", o.id === x.source && "ring-3 ring-brand-500")}>
              <Pic project={project} source={o} view={frameFor(seenAt(o, o.length / 2), "close")} frame={get(middle(o))} className="mx-auto h-full" />
            </button>
          </li>
        ))}
        <li>
          <button type="button" aria-label="원본 가져오기" onClick={onGet} className="press grid h-24 w-full place-items-center rounded-btn bg-subtle hover:bg-line-soft">
            <Icon name="plus" />
          </button>
        </li>
      </ul>
      {s?.kind === "video" && (
        <FormField label="원본에서 시작할 때">
          <Scrub label="원본에서 시작할 때" frames={frames} source={s} at={x.from} ranges={[{ from: x.from, to: Math.min(s.length, x.from + x.seconds), mine: true }]} onAt={(at) => onSet({ from: onFrame(Math.max(0, Math.min(at, s.length - Math.min(x.seconds, s.length)))) }, `over-from-${x.id}`)} />
        </FormField>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Seconds id="over-start" label="덮기 시작(초)" value={start} onSet={(v) => onSet({ start: onFrame(x.start + v - start) }, `over-start-${x.id}`)} />
        <Seconds id="over-long" label="덮는 길이(초)" value={x.seconds} min={2 * STEP} max={room} onSet={(v) => onSet({ seconds: v }, `over-long-${x.id}`)} />
      </div>
      <Slide label="확대" min={1} max={3} value={x.frame.zoom} show={`${Math.round(x.frame.zoom * 100)}%`} onChange={(zoom) => onSet({ frame: { ...x.frame, zoom } }, `over-zoom-${x.id}`)} />
      <Slide label="가로 위치" value={x.frame.x} show={`${Math.round(x.frame.x * 100)}%`} onChange={(v) => onSet({ frame: { ...x.frame, x: v } }, `over-x-${x.id}`)} />
      <Slide label="세로 위치" value={x.frame.y} show={`${Math.round(x.frame.y * 100)}%`} onChange={(v) => onSet({ frame: { ...x.frame, y: v } }, `over-y-${x.id}`)} />
      <Anchor tied={x.tie !== undefined} index={index} onTied={(tied) => onSet(retie(edit, x, tied))} />
      <Plain className="-ml-3 text-danger" onClick={onDrop}>
        덮는 화면 삭제
      </Plain>
    </Panel>
  );
}

type VoiceProps = { project: string; sound: Sound; index: number; edit: EditPlan; source: Source | undefined; onSet: (part: Partial<Sound>, key?: string) => void; onDrop: () => void; onClose: () => void };
/** 화면과 따로 가는 소리 */
export function VoiceTool({ project, sound: x, index, edit, source: s, onSet, onDrop, onClose }: VoiceProps) {
  const [last] = useState(x.volume || 1);
  const url = mediaUrl(project, x.source);
  const waves = useWaves([url]);
  const start = startOf(edit, x);
  return (
    <Panel title="소리" sub={x.name ?? (s?.shows || s?.name || "")} onClose={onClose}>
      <div className="h-16 rounded-btn bg-subtle text-body">
        <Wave wave={waves.get(url)} from={x.from} seconds={x.seconds} volume={x.volume} className="h-full w-full" />
      </div>
      <Slide label="소리 크기" step={0.05} value={x.volume} show={`${Math.round(x.volume * 100)}%`} onChange={(volume) => onSet({ volume }, `volume-${x.id}`)} />
      <Plain className="-ml-3" onClick={() => onSet({ volume: x.volume ? 0 : last })}>
        {x.volume ? "소리 끄기" : "소리 켜기"}
      </Plain>
      <div className="grid grid-cols-2 gap-3">
        <Seconds id="sound-start" label="시작(초)" value={start} onSet={(v) => onSet({ start: onFrame(x.start + v - start), own: undefined }, `sound-start-${x.id}`)} />
        <Seconds id="sound-long" label="길이(초)" value={x.seconds} min={2 * STEP} max={s?.length ? onFrame(s.length - x.from) : undefined} onSet={(v) => onSet({ seconds: v, own: undefined }, `sound-long-${x.id}`)} />
      </div>
      <Anchor tied={x.tie !== undefined} index={index} onTied={(tied) => onSet({ ...retie(edit, x, tied), own: undefined })} />
      <Plain className="-ml-3 text-danger" onClick={onDrop}>
        소리 삭제
      </Plain>
    </Panel>
  );
}

type TimeProps = { fit: Fit; onFit: (f: Fit) => void; lengthOf: LengthOf; onEdit: (next: (e: EditPlan) => EditPlan, key?: string) => void; index: number; cut: Cut; edit: EditPlan; source: Source | undefined; frames: Frames; onChange: (part: Partial<Cut>, key?: string) => void; onClose: () => void };
export function TimeTool({ fit, onFit, lengthOf, onEdit, index, cut, edit, source: s, frames, onChange, onClose }: TimeProps) {
  const long = s?.length ?? 0;
  const set = (seconds: number) => onEdit((e) => trimCut(e, cut.id, "end", seconds - (e.cuts.find((c) => c.id === cut.id)?.seconds ?? cut.seconds), fit, lengthOf).edit, `seconds-${cut.id}`);
  /** 누르기 전에 알리는 안 되는 까닭 */
  const longer = trimCut(edit, cut.id, "end", STEP, fit, lengthOf).short;
  const shorter = trimCut(edit, cut.id, "end", -STEP, fit, lengthOf).short;
  return (
    <Panel title="길이" sub={`장면 ${index + 1}`} onClose={onClose}>
      <div className="flex items-center gap-2">
        <IconButton label="한 프레임 짧게" className="border border-line" disabled={shorter !== null} onClick={() => set(cut.seconds - STEP)}>
          −
        </IconButton>
        <SecondsInput aria-label="장면 길이(초)" value={cut.seconds} onSet={set} className="text-center" />
        <IconButton label="한 프레임 길게" className="border border-line" disabled={longer !== null} onClick={() => set(cut.seconds + STEP)}>
          <Icon name="plus" className="h-4 w-4" />
        </IconButton>
      </div>
      {(longer ?? shorter) && <p className="text-sm font-semibold text-danger">{longer ?? shorter}</p>}
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">길이를 바꿀 때</legend>
        {(Object.keys(FITS) as Fit[]).map((k) => (
          <Choice key={k} name="length-fit" on={fit === k} onPick={() => onFit(k)} label={FITS[k]} />
        ))}
      </fieldset>
      {s && long > 0 && (
        <FormField label="원본에서 시작할 때">
          <Scrub label="원본에서 시작할 때" frames={frames} source={s} at={cut.from} ranges={usedIn(edit, s.id, long).map((u) => ({ from: u.from, to: u.to, label: String(u.index + 1), mine: u.index === index }))} onAt={(at) => onChange({ from: onFrame(Math.max(0, Math.min(at, long - Math.min(cut.seconds, long)))) }, `cut-from-${cut.id}`)} />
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

type SoundProps = { onDetach: () => void; project: string; index: number; cut: Cut; source: Source | undefined; onChange: (part: Partial<Cut>, key?: string) => void; onClose: () => void };
export function SoundTool({ onDetach, project, index, cut, source: s, onChange, onClose }: SoundProps) {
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
          <Plain className="border border-line" disabled={!cut.volume} onClick={onDetach}>
            화면과 소리 분리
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
