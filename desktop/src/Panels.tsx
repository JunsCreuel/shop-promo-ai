import { useRef, useState, type PointerEvent } from "react";
import { ACCENTS, type Accent } from "@/components/reels/drawReel";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { FormField } from "@/components/ui/FormField";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { round1, type Cut, type EditPlan } from "@/lib/reels/edit";
import { industryRule } from "@/lib/reels/refs";
import type { Source } from "@/lib/reels/source";
import { usedIn } from "@/lib/reels/views";
import { cn } from "@/lib/utils/cn";
import { Slide } from "./fields";
import type { Music, Project } from "./project";
import type { Strips } from "./strip";

/** 원본 한 편의 띠: 어느 구간을 쓰고 있는지. 이 장면의 구간은 끌어서 옮긴다 */
export function Origin({ cut, index, edit, source, strips, onMove }: { cut: Cut; index: number; edit: EditPlan; source: Source; strips: Strips; onMove: (from: number) => void }) {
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
        <h4 className="text-sm font-bold">사용 구간</h4>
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
          aria-label="사용 구간 옮기기"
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

/** 인스타에 올릴 글과 영상 전체 설정 */
export function PostPanel({ project, odd, note, onAccent, onPost }: { project: Project; /** 예약 정보와 다른 값 */ odd: readonly string[]; note?: string; onAccent: (a: Accent) => void; onPost: (post: string) => void }) {
  const rule = industryRule(project.brief.industry);
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <Textarea aria-label="인스타 글" rows={12} value={project.post} maxLength={2200} onChange={(e) => onPost(e.target.value)} />
        <p className="text-sm text-muted tabular-nums">
          {project.post.length}자 · 참고 길이 {rule.chars}자
        </p>
        {odd.length > 0 && (
          <p role="status" className="text-sm text-danger">
            예약 정보와 다른 값: {odd.join(", ")}
          </p>
        )}
        <CopyButton text={project.post} label="글 복사" />
      </section>
      <FormField label="자막 강조 색" htmlFor="accent">
        <Select id="accent" value={project.accent} onChange={(e) => onAccent(e.target.value as Accent)} options={(Object.keys(ACCENTS) as Accent[]).map((id) => ({ value: id, label: ACCENTS[id].label }))} />
      </FormField>
      {note && <p className="text-sm text-muted">{note}</p>}
    </div>
  );
}

export function MusicPanel({ music, sound, onVolume, onSnap, onDrop }: { music: Music; sound: string; onVolume: (v: number) => void; onSnap: () => void; onDrop: () => void }) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-base font-semibold break-all">{music.name}</p>
        <p className="text-sm text-muted">{sound}</p>
      </div>
      <Slide label="음악 크기" step={0.05} value={music.volume} show={`${Math.round(music.volume * 100)}%`} onChange={onVolume} />
      <Button variant="secondary" block disabled={!music.beats.length} onClick={onSnap}>
        장면 전환을 박자에 맞추기
      </Button>
      <Button variant="ghost" block className="text-danger!" onClick={onDrop}>
        음악 삭제
      </Button>
    </div>
  );
}
