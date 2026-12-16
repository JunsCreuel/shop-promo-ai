import { useState, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { TEXT_FONTS, round1, type Cut, type CutText, type EditPlan, type FactKey, type TextFont } from "@/lib/reels/edit";
import type { Source } from "@/lib/reels/source";
import { swapsFor, type Repeat, type Swap } from "@/lib/reels/views";
import { cn } from "@/lib/utils/cn";
import { LineInput, Slide, TextButton } from "./fields";
import { Mark } from "./icons";
import { Origin } from "./Panels";
import { clampSeconds, mediaUrl } from "./project";
import { frameAt, type Strips } from "./strip";

const options = <K extends string>(o: Record<K, string>) => (Object.keys(o) as K[]).map((value) => ({ value, label: o[value] }));
const SIZE = options({ huge: "아주 크게", big: "크게", mid: "보통", small: "작게" });
const PLACE = options({ top: "위", center: "가운데", bottom: "아래" });
const LOOK = options({ plain: "없음", shade: "어두운 그림자", box: "검은 상자", outline: "검은 테두리" });
const INK = options({ light: "흰색", dark: "검은색", accent: "강조 색" });
const VIEW = options({ fill: "화면 가득", whole: "사진 전체", band: "가운데 띠" });
const MOTION = options({ none: "없음", in: "천천히 확대", out: "천천히 축소" });
const NEW: CutText = { text: "", size: "mid", place: "bottom", look: "shade", ink: "light", from: 0, to: null };
const within = (v: string, max: number) => round1(Math.min(max, Math.max(0, Number(v) || 0)));
export type Tool = "font" | "place" | "time";
const TOOLS: readonly { id: Tool; label: string; icon: ReactNode }[] = [
  { id: "font", label: "글꼴", icon: <span aria-hidden className="text-base">Aa</span> },
  { id: "place", label: "위치", icon: <Mark name="align" /> },
  { id: "time", label: "길이", icon: <Mark name="clock" /> },
];

/** 장면 하나를 알아보는 작은 그림 */
export function SceneThumb({ cut, source, strips, project, className }: { cut: Cut; source: Source | undefined; strips: Strips; project: string; className?: string }) {
  const photo = source?.kind === "photo";
  return <img src={photo ? mediaUrl(project, source.id) : frameAt(strips, source, cut.from + cut.seconds / 2)} alt="" draggable={false} style={{ objectPosition: `${cut.frame.x * 100}% ${cut.frame.y * 100}%` }} className={cn("bg-ink object-cover", className)} />;
}

/** 장면 이름: 안내만 하는 마지막 장면은 "예약 안내", 나머지는 보이는 것 */
export const sceneName = (cut: Cut, index: number, all: number, source: Source | undefined, word: string): string => (index === all - 1 && cut.texts.some((x) => x.fact === "shop" || x.fact === "action") ? `${word || "가게"} 안내` : source ? source.shows || source.name : "삭제한 자료");

type RowProps = {
  project: string;
  cut: Cut;
  index: number;
  name: string;
  open: boolean;
  source: Source | undefined;
  strips: Strips;
  /** 그 장면에서 바로 할 일 (예약 방법 추가 · 자막 추가) */
  notes: ReactNode;
  onOpen: () => void;
  children: ReactNode;
};

/** 장면 목록 한 줄. 고른 장면만 아래로 펼친다 */
export function SceneRow({ project, cut, index, name, open, source, strips, notes, onOpen, children }: RowProps) {
  return (
    <li className={cn("border-b border-line-soft border-l-[3px] pl-3", open ? "border-l-brand-500" : "border-l-transparent")}>
      <button id={`scene-${cut.id}`} type="button" aria-expanded={open} aria-current={open || undefined} aria-label={`장면 ${index + 1}, ${name}, ${cut.seconds}초`} onClick={onOpen} className="press flex w-full items-center gap-3 py-3 text-left">
        <span className={cn("w-6 shrink-0 text-base tabular-nums", open ? "font-bold text-brand-700" : "text-body")}>{String(index + 1).padStart(2, "0")}</span>
        <SceneThumb cut={cut} source={source} strips={strips} project={project} className="hidden h-16 w-20 shrink-0 rounded-btn @min-[1200px]:block" />
        <span className="min-w-0 flex-1 text-base font-bold break-keep">{name}</span>
        <span className="shrink-0 text-sm text-body tabular-nums">{cut.seconds}초</span>
      </button>
      {notes && <div className="-mt-1 space-y-1 pb-3 pl-9 text-sm @min-[1200px]:pl-[128px]">{notes}</div>}
      {open && <div className="pb-4">{children}</div>}
    </li>
  );
}

type FieldsProps = {
  project: string;
  cut: Cut;
  index: number;
  edit: EditPlan;
  source: Source | undefined;
  sources: readonly Source[];
  strips: Strips;
  repeat: Repeat | undefined;
  tool: Tool | null;
  onTool: (t: Tool | null) => void;
  /** 나눌 수 있는 자리에 있으면 */
  canSplit: boolean;
  canCopy: boolean;
  onChange: (part: Partial<Cut>, key?: string) => void;
  /** 자막 하나 삭제 */
  onDropText: (i: number) => void;
  /** 자막을 손으로 고쳤다. fact = 예약 정보에서 온 자막이면 그 칸 */
  onOwn: (i: number, text: string, fact: FactKey | undefined) => void;
  onSwap: (s: Swap) => void;
  onMove: (by: -1 | 1) => void;
  onSplit: () => void;
  onCopy: () => void;
  onRemove: () => void;
};

/** 고른 장면: 자막 → 글꼴 · 위치 · 길이 → 화면 → 장면 동작 */
export function SceneFields({ project, cut, index, edit, source, sources, strips, repeat, tool, onTool, canSplit, canCopy, onChange, onDropText, onOwn, onSwap, onMove, onSplit, onCopy, onRemove }: FieldsProps) {
  const [line, setLine] = useState(0);
  const n = Math.min(line, cut.texts.length - 1);
  const x: CutText | undefined = cut.texts[n];
  const text = (part: Partial<CutText>, key?: string) => onChange({ texts: cut.texts.map((o, i) => (i === n ? { ...o, ...part } : o)) }, key);
  const frame = (part: Partial<Cut["frame"]>, key?: string) => onChange({ frame: { ...cut.frame, ...part } }, key);
  const long = source?.length ?? 0;
  const swaps = swapsFor(edit, index, sources);
  const many = cut.texts.length > 1;
  return (
    <div className="space-y-4">
      {repeat && (
        <div role="status" className="flex items-center rounded-btn bg-subtle py-1 pl-3 text-sm">
          <span className="flex-1 font-semibold">{repeat.of + 1}번과 겹침</span>
          <TextButton onClick={() => onChange({ again: true })}>반복 유지</TextButton>
        </div>
      )}
      {cut.again && (
        <div className="flex items-center text-sm text-muted">
          <span className="flex-1">반복 유지 중</span>
          <TextButton onClick={() => onChange({ again: undefined })}>해제</TextButton>
        </div>
      )}
      <div className="space-y-2">
        {cut.texts.map((o, i) => (
          <div key={i} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-1">
            <span className={cn("text-sm", many && i === n ? "font-bold text-ink" : "text-body")}>자막{many ? ` ${i + 1}` : ""}</span>
            <LineInput label={`자막 ${i + 1}`} value={o.text} maxLength={40} on={many && i === n} onFocus={() => setLine(i)} onChange={(v) => onOwn(i, v, o.fact)} />
            <TextButton onClick={() => onDropText(i)}>자막 삭제</TextButton>
          </div>
        ))}
        {cut.texts.length < 4 && (
          <TextButton
            onClick={() => {
              onChange({ texts: [...cut.texts, NEW] });
              setLine(cut.texts.length);
            }}
          >
            <Icon name="plus" className="h-4 w-4" />
            자막 추가
          </TextButton>
        )}
      </div>
      <div role="group" aria-label="자막과 길이" className="grid grid-cols-3 divide-x divide-line-soft border-y border-line-soft">
        {TOOLS.map((o) => (
          <button key={o.id} type="button" aria-expanded={tool === o.id} disabled={o.id !== "time" && !x} onClick={() => onTool(tool === o.id ? null : o.id)} className={cn("press flex h-12 items-center justify-center gap-2 text-base whitespace-nowrap disabled:text-line", tool === o.id ? "font-bold text-ink shadow-[inset_0_-2px_0_var(--color-brand-500)]" : "text-body hover:bg-subtle")}>
            {o.icon}
            {o.label}
          </button>
        ))}
      </div>
      {tool === "font" && x && (
        <div className="grid grid-cols-2 gap-3">
          <FormField label={many ? `자막 ${n + 1} 글꼴` : "글꼴"} htmlFor="text-font">
            <Select id="text-font" value={x.font ?? "gothic"} options={options(TEXT_FONTS)} onChange={(e) => text({ font: e.target.value as TextFont })} />
          </FormField>
          <FormField label="크기" htmlFor="text-size">
            <Select id="text-size" value={x.size} options={SIZE} onChange={(e) => text({ size: e.target.value as CutText["size"] })} />
          </FormField>
          <FormField label="글자색" htmlFor="text-ink">
            <Select id="text-ink" value={x.ink} options={INK} onChange={(e) => text({ ink: e.target.value as CutText["ink"] })} />
          </FormField>
          <FormField label="배경" htmlFor="text-look">
            <Select id="text-look" value={x.look} options={LOOK} onChange={(e) => text({ look: e.target.value as CutText["look"] })} />
          </FormField>
        </div>
      )}
      {tool === "place" && x && (
        <div role="radiogroup" aria-label={many ? `자막 ${n + 1} 위치` : "자막 위치"} className="grid grid-cols-3 gap-2">
          {PLACE.map((o) => (
            <button key={o.value} type="button" role="radio" aria-checked={x.place === o.value} onClick={() => text({ place: o.value })} className={cn("press h-11 rounded-btn text-base font-semibold", x.place === o.value ? "border-2 border-brand-500 bg-brand-50 text-ink" : "border border-line text-body hover:bg-subtle")}>
              {o.label}
            </button>
          ))}
        </div>
      )}
      {tool === "time" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="장면 길이(초)" htmlFor="cut-seconds">
              <Input id="cut-seconds" type="number" min={0.5} step={0.1} value={cut.seconds} onChange={(e) => onChange({ seconds: clampSeconds(cut, Number(e.target.value) || 0, long) }, `seconds-${cut.id}`)} />
            </FormField>
            {long > 0 && (
              <FormField label="영상 시작(초)" htmlFor="cut-from">
                <Input id="cut-from" type="number" min={0} max={long} step={0.1} value={cut.from} onChange={(e) => onChange({ from: within(e.target.value, long - 0.1) }, `cut-from-${cut.id}`)} />
              </FormField>
            )}
            {x && (
              <>
                <FormField label={`자막${many ? ` ${n + 1}` : ""} 시작(초)`} htmlFor="text-from" className="col-start-1">
                  <Input id="text-from" type="number" min={0} max={cut.seconds} step={0.1} value={x.from} onChange={(e) => text({ from: within(e.target.value, cut.seconds) }, `from-${cut.id}-${n}`)} />
                </FormField>
                <FormField label={`자막${many ? ` ${n + 1}` : ""} 끝(초)`} htmlFor="text-to">
                  <Input id="text-to" type="number" min={0} max={cut.seconds} step={0.1} value={x.to ?? cut.seconds} onChange={(e) => text({ to: Number(e.target.value) >= cut.seconds ? null : Math.max(x.from, within(e.target.value, cut.seconds)) }, `to-${cut.id}-${n}`)} />
                </FormField>
              </>
            )}
          </div>
          {source && long > 0 && <Origin key={source.id} cut={cut} index={index} edit={edit} source={source} strips={strips} onMove={(from) => onChange({ from }, `cut-from-${cut.id}`)} />}
        </div>
      )}
      <details>
        <summary className="cursor-pointer rounded-btn py-1 text-base font-semibold">화면 설정</summary>
        <div className="mt-3 space-y-4">
          {swaps.length > 0 && (
            <section className="space-y-2">
              <h4 className="text-sm font-bold">다른 장면으로 교체</h4>
              <ul className="flex gap-2 overflow-x-auto pb-1">
                {swaps.slice(0, 8).map((v) => {
                  const from = sources.find((s) => s.id === v.source);
                  return (
                    <li key={v.key} className="w-16 shrink-0">
                      <button type="button" aria-label={`${v.label}로 교체`} title={v.label} onClick={() => onSwap(v)} className="press block w-full text-left">
                        <img src={from?.kind === "photo" ? mediaUrl(project, from.id) : frameAt(strips, from, v.from + v.seconds / 2)} alt="" className="h-24 w-full rounded-btn object-cover" />
                        <span className="mt-1 block truncate text-sm tabular-nums">{from?.kind === "video" ? `${v.from}초` : v.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <FormField label="자료" htmlFor="cut-source">
            <Select id="cut-source" value={cut.source} options={sources.map((s) => ({ value: s.id, label: s.shows || s.name }))} onChange={(e) => onChange({ source: e.target.value, from: 0, volume: sources.find((s) => s.id === e.target.value)?.hasSound ? 1 : 0 })} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="채우기" htmlFor="cut-view">
              <Select id="cut-view" value={cut.frame.view} options={VIEW} onChange={(e) => frame({ view: e.target.value as Cut["frame"]["view"] })} />
            </FormField>
            {!long && (
              <FormField label="움직임" htmlFor="cut-motion">
                <Select id="cut-motion" value={cut.motion} options={MOTION} onChange={(e) => onChange({ motion: e.target.value as Cut["motion"] })} />
              </FormField>
            )}
          </div>
          <Slide label="확대" min={1} max={3} value={cut.frame.zoom} show={`${Math.round(cut.frame.zoom * 100)}%`} onChange={(zoom) => frame({ zoom }, `zoom-${cut.id}`)} />
          <Slide label="가로 위치" value={cut.frame.x} show={`${Math.round(cut.frame.x * 100)}%`} onChange={(v) => frame({ x: v }, `x-${cut.id}`)} />
          <Slide label="세로 위치" value={cut.frame.y} show={`${Math.round(cut.frame.y * 100)}%`} onChange={(v) => frame({ y: v }, `y-${cut.id}`)} />
          {source?.hasSound && <Slide label="촬영 소리" step={0.05} value={cut.volume} show={`${Math.round(cut.volume * 100)}%`} onChange={(volume) => onChange({ volume }, `volume-${cut.id}`)} />}
        </div>
      </details>
      <div role="group" aria-label={`장면 ${index + 1} 동작`} className="-ml-3 flex flex-wrap">
        <TextButton disabled={index === 0} onClick={() => onMove(-1)}>
          앞으로
        </TextButton>
        <TextButton disabled={index === edit.cuts.length - 1} onClick={() => onMove(1)}>
          뒤로
        </TextButton>
        <TextButton disabled={!canSplit} onClick={onSplit}>
          나누기
        </TextButton>
        <TextButton disabled={!canCopy} onClick={onCopy}>
          복제
        </TextButton>
        <TextButton danger onClick={onRemove}>
          장면 삭제
        </TextButton>
      </div>
    </div>
  );
}
