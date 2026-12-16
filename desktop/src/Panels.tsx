import { useRef, useState, type PointerEvent } from "react";
import { ACCENTS, type Accent } from "@/components/reels/drawReel";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { round1, type Cut, type CutText, type EditPlan, type FactKey } from "@/lib/reels/edit";
import { industryRule } from "@/lib/reels/refs";
import type { Source } from "@/lib/reels/source";
import { swapsFor, usedIn, type Repeat, type Swap } from "@/lib/reels/views";
import { cn } from "@/lib/utils/cn";
import { Slide, TextButton, Title } from "./fields";
import { clampSeconds, type Music, type Project } from "./project";
import { frameAt, type Strips } from "./strip";

const options = <K extends string>(o: Record<K, string>) => (Object.keys(o) as K[]).map((value) => ({ value, label: o[value] }));
const SIZE = options({ huge: "아주 크게", big: "크게", mid: "보통", small: "작게" });
const PLACE = options({ top: "위", center: "가운데", bottom: "아래" });
const LOOK = options({ plain: "글자만", shade: "뒤를 어둡게", box: "검은 상자", outline: "검은 테두리" });
const INK = options({ light: "흰 글자", dark: "검은 글자", accent: "강조 색" });
const VIEW = options({ fill: "화면 가득", whole: "자르지 않고 넓게", band: "가운데 띠" });
const MOTION = options({ none: "움직임 없음", in: "천천히 가까이", out: "천천히 멀리" });
const NEW: CutText = { text: "", size: "mid", place: "bottom", look: "shade", ink: "light", from: 0, to: null };
const within = (v: string, max: number) => round1(Math.min(max, Math.max(0, Number(v) || 0)));

type CutProps = {
  cut: Cut;
  index: number;
  edit: EditPlan;
  source: Source | undefined;
  sources: readonly Source[];
  strips: Strips;
  repeat: Repeat | undefined;
  onChange: (part: Partial<Cut>, key?: string) => void;
  /** 자막 하나 삭제. fact = 홍보 정보에서 온 자막이면 그 칸 */
  onDropText: (i: number) => void;
  /** 홍보 정보에서 온 자막을 손으로 고쳤다 */
  onOwn: (i: number, text: string, fact: FactKey | undefined) => void;
  onSwap: (s: Swap) => void;
};

/** 오른쪽: 고른 장면 */
export function CutPanel({ cut, index, edit, source, sources, strips, repeat, onChange, onDropText, onOwn, onSwap }: CutProps) {
  const text = (i: number, part: Partial<CutText>, key?: string) => onChange({ texts: cut.texts.map((x, n) => (n === i ? { ...x, ...part } : x)) }, key);
  const frame = (part: Partial<Cut["frame"]>, key?: string) => onChange({ frame: { ...cut.frame, ...part } }, key);
  const long = source?.length ?? 0;
  const swaps = swapsFor(edit, index, sources);
  return (
    <div className="space-y-6 p-5">
      <section className="space-y-2">
        <Title>장면 {index + 1}</Title>
        <p className="text-sm text-body">{cut.reason}</p>
        {repeat && (
          <div role="status" className="flex items-center gap-2 rounded-btn bg-subtle py-1 pl-3 text-sm">
            <span className="flex-1">장면 {repeat.of + 1}과 같은 화면 반복</span>
            <TextButton onClick={() => onChange({ again: true })}>반복 유지</TextButton>
          </div>
        )}
        {cut.again && (
          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="flex-1">반복 유지 중</span>
            <TextButton onClick={() => onChange({ again: undefined })}>해제</TextButton>
          </div>
        )}
      </section>
      {swaps.length > 0 && (
        <section className="space-y-3">
          <Title>안 쓴 장면으로 바꾸기</Title>
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {swaps.slice(0, 8).map((v) => (
              <li key={v.key} className="w-16 shrink-0">
                <button type="button" aria-label={`${v.label}로 바꾸기`} title={v.label} onClick={() => onSwap(v)} className="press block w-full text-left">
                  <img src={frameAt(strips, sources.find((x) => x.id === v.source), v.from + v.seconds / 2)} alt="" className="h-28 w-full rounded-print object-cover" />
                  <span className="mt-1 block truncate text-xs tabular-nums">{sources.find((x) => x.id === v.source)?.kind === "video" ? `${v.from}초` : v.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <Title>자막</Title>
          <TextButton disabled={cut.texts.length >= 4} onClick={() => onChange({ texts: [...cut.texts, NEW] })}>
            자막 추가
          </TextButton>
        </div>
        {cut.texts.map((x, i) => (
          <div key={i} className="space-y-2 rounded-card border border-line-soft p-3">
            <Input aria-label={`자막 ${i + 1}`} value={x.text} maxLength={40} onChange={(e) => onOwn(i, e.target.value, x.fact)} />
            <div className="grid grid-cols-2 gap-2">
              <Select aria-label="글자 크기" value={x.size} options={SIZE} onChange={(e) => text(i, { size: e.target.value as CutText["size"] })} />
              <Select aria-label="자리" value={x.place} options={PLACE} onChange={(e) => text(i, { place: e.target.value as CutText["place"] })} />
              <Select aria-label="글자 바탕" value={x.look} options={LOOK} onChange={(e) => text(i, { look: e.target.value as CutText["look"] })} />
              <Select aria-label="글자색" value={x.ink} options={INK} onChange={(e) => text(i, { ink: e.target.value as CutText["ink"] })} />
            </div>
            <div className="flex items-center gap-2 text-sm text-muted">
              <Input aria-label="나타나는 초" type="number" min={0} max={cut.seconds} step={0.1} value={x.from} onChange={(e) => text(i, { from: within(e.target.value, cut.seconds) }, `from-${cut.id}-${i}`)} />
              ~
              <Input aria-label="사라지는 초" type="number" min={0} max={cut.seconds} step={0.1} value={x.to ?? cut.seconds} onChange={(e) => text(i, { to: Number(e.target.value) >= cut.seconds ? null : Math.max(x.from, within(e.target.value, cut.seconds)) }, `to-${cut.id}-${i}`)} />
              초
              <TextButton onClick={() => onDropText(i)}>자막 삭제</TextButton>
            </div>
          </div>
        ))}
      </section>
      {source && long > 0 && <Origin key={source.id} cut={cut} index={index} edit={edit} source={source} strips={strips} onMove={(from) => onChange({ from }, `cut-from-${cut.id}`)} />}
      <section className="space-y-3">
        <Title>화면</Title>
        <FormField label="원본" htmlFor="cut-source">
          <Select id="cut-source" value={cut.source} options={sources.map((s) => ({ value: s.id, label: s.shows || s.name }))} onChange={(e) => onChange({ source: e.target.value, from: 0, volume: sources.find((s) => s.id === e.target.value)?.hasSound ? 1 : 0 })} />
        </FormField>
        <div className="grid grid-cols-2 gap-2">
          <FormField label="길이(초)" htmlFor="cut-seconds">
            <Input id="cut-seconds" type="number" min={0.5} step={0.1} value={cut.seconds} onChange={(e) => onChange({ seconds: clampSeconds(cut, Number(e.target.value) || 0, long) }, `seconds-${cut.id}`)} />
          </FormField>
          {long > 0 && (
            <FormField label="원본 시작(초)" htmlFor="cut-from">
              <Input id="cut-from" type="number" min={0} max={long} step={0.1} value={cut.from} onChange={(e) => onChange({ from: within(e.target.value, long - 0.1) }, `cut-from-${cut.id}`)} />
            </FormField>
          )}
        </div>
        <Select aria-label="구도" value={cut.frame.view} options={VIEW} onChange={(e) => frame({ view: e.target.value as Cut["frame"]["view"] })} />
        {!long && <Select aria-label="움직임" value={cut.motion} options={MOTION} onChange={(e) => onChange({ motion: e.target.value as Cut["motion"] })} />}
        <Slide label="가까이" min={1} max={3} value={cut.frame.zoom} onChange={(zoom) => frame({ zoom }, `zoom-${cut.id}`)} />
        <Slide label="좌우" value={cut.frame.x} onChange={(x) => frame({ x }, `x-${cut.id}`)} />
        <Slide label="위아래" value={cut.frame.y} onChange={(y) => frame({ y }, `y-${cut.id}`)} />
        {source?.hasSound && <Slide label="찍힌 소리" step={0.05} value={cut.volume} show={`${Math.round(cut.volume * 100)}%`} onChange={(volume) => onChange({ volume }, `volume-${cut.id}`)} />}
      </section>
    </div>
  );
}

/** 원본 한 편의 띠: 어느 구간을 쓰고 있는지. 이 장면의 구간은 끌어서 옮긴다 */
function Origin({ cut, index, edit, source, strips, onMove }: { cut: Cut; index: number; edit: EditPlan; source: Source; strips: Strips; onMove: (from: number) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const [hold, setHold] = useState<{ x: number; from: number } | null>(null);
  const strip = strips.get(source.id) ?? [];
  const used = usedIn(edit, source.id, source.length);
  const part = (n: number) => `${(n / source.length) * 100}%`;
  const move = (e: PointerEvent<HTMLElement>) => {
    const w = bar.current?.getBoundingClientRect().width;
    if (hold && w) onMove(round1(Math.max(0, Math.min(Math.max(0, source.length - cut.seconds), hold.from + ((e.clientX - hold.x) / w) * source.length))));
  };
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between">
        <Title>원본에서 쓰는 구간</Title>
        <span className="text-sm text-muted tabular-nums">
          {cut.from}~{round1(Math.min(source.length, cut.from + cut.seconds))} / {round1(source.length)}초
        </span>
      </div>
      <div ref={bar} className="relative h-14 overflow-hidden rounded-print bg-ink select-none">
        <div className="flex h-full">
          {strip.map((f) => (
            <img key={f.at} src={f.src} alt="" draggable={false} className="h-full min-w-0 flex-1 object-cover opacity-60" />
          ))}
        </div>
        {used
          .filter((u) => u.index !== index)
          .map((u) => (
            <span key={u.index} className="pointer-events-none absolute inset-y-0 border-2 border-white bg-white/25 text-center text-xs font-bold text-white" style={{ left: part(u.from), width: part(Math.max(0.2, u.to - u.from)) }}>
              {u.index + 1}
            </span>
          ))}
        <span
          role="slider"
          aria-label="쓰는 구간 옮기기"
          aria-valuemin={0}
          aria-valuemax={source.length}
          aria-valuenow={cut.from}
          tabIndex={0}
          onKeyDown={(e) => {
            const by = e.key === "ArrowLeft" ? -0.1 : e.key === "ArrowRight" ? 0.1 : 0;
            if (!by) return;
            e.preventDefault();
            e.stopPropagation();
            onMove(round1(Math.max(0, Math.min(Math.max(0, source.length - cut.seconds), cut.from + by))));
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setHold({ x: e.clientX, from: cut.from });
          }}
          onPointerMove={move}
          onPointerUp={() => setHold(null)}
          onPointerCancel={() => setHold(null)}
          className={cn("absolute inset-y-0 min-w-3 cursor-grab touch-none border-2 border-brand-500 bg-brand-500/30 text-center text-xs font-bold text-white", hold && "cursor-grabbing")}
          style={{ left: part(Math.min(cut.from, source.length)), width: part(Math.min(source.length - cut.from, cut.seconds)) }}
        >
          {index + 1}
        </span>
      </div>
    </section>
  );
}

/** 오른쪽: 영상 전체 */
export function WholePanel({ project, edit, sound, onAccent, onPost }: { project: Project; edit: EditPlan; sound: string; onAccent: (a: Accent) => void; onPost: (post: string) => void }) {
  const rule = industryRule(project.brief.industry);
  return (
    <div className="space-y-6 p-5">
      <section className="space-y-1">
        <Title>{edit.name}</Title>
        <p className="text-sm text-body">
          {edit.who} · {edit.why}
        </p>
        <p className="text-sm text-muted">{sound}</p>
      </section>
      <FormField label="강조 색" htmlFor="accent">
        <Select id="accent" value={project.accent} onChange={(e) => onAccent(e.target.value as Accent)} options={(Object.keys(ACCENTS) as Accent[]).map((id) => ({ value: id, label: ACCENTS[id].label }))} />
      </FormField>
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <Title>인스타 글</Title>
          <span className="text-sm text-muted tabular-nums">
            {project.post.length}자 · 레퍼런스 {rule.chars}자
          </span>
        </div>
        <Textarea aria-label="인스타 글" rows={10} value={project.post} maxLength={2200} onChange={(e) => onPost(e.target.value)} />
        <CopyButton text={project.post} label="글 복사" />
      </section>
    </div>
  );
}

export function MusicPanel({ music, onVolume, onSnap, onDrop }: { music: Music; onVolume: (v: number) => void; onSnap: () => void; onDrop: () => void }) {
  return (
    <div className="space-y-4 p-5">
      <Title>음악</Title>
      <p className="truncate text-sm text-body">{music.name}</p>
      <Slide label="소리" step={0.05} value={music.volume} show={`${Math.round(music.volume * 100)}%`} onChange={onVolume} />
      <Button variant="secondary" block disabled={!music.beats.length} onClick={onSnap}>
        장면이 바뀌는 곳을 박자에 맞추기
      </Button>
      <Button variant="ghost" block onClick={onDrop}>
        음악 삭제
      </Button>
    </div>
  );
}
