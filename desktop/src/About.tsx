import { useRef, useState, type PointerEvent } from "react";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { H, W, place, type Box } from "@/lib/reels/edit";
import { tallOf } from "@/lib/reels/facts";
import { MOMENTS, ROLES, ROLE_IDS, SAFE, frameFor, spotFor, type Moment, type Role, type Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { Panel, Plain } from "./controls";
import type { Project } from "./project";

const round2 = (n: number) => Math.round(n * 100) / 100;
const video = () => {
  const el = document.getElementById("source-video");
  return el instanceof HTMLVideoElement ? el : null;
};
const MARKS = { point: "자막이 가리면 안 되는 곳", subject: "상품 전체" } as const;

type AboutProps = { project: Project; source: Source; mark: keyof typeof MARKS | null; looking: boolean; look: { bad: boolean; text: string } | null; onMark: (m: keyof typeof MARKS | null) => void; onLook: () => void; onChange: (part: Partial<Source>, key?: string) => void; onClose: () => void };
/** 원본에 보이는 것과 초안에 쓸 말. 열었을 때만 보인다 */
export function About({ source: s, mark, looking, look, onMark, onLook, onChange, onClose }: AboutProps) {
  const moment = (i: number, part: Partial<Moment>, key?: string) => onChange({ moments: s.moments.map((m, n) => (n === i ? { ...m, ...part } : m)) }, key);
  const add = (kind: "change" | "reveal") => onChange({ moments: [...s.moments.filter((x) => kind !== "reveal" || x.kind !== "reveal"), { at: round2(video()?.currentTime ?? 0), kind, note: "" }].sort((a, b) => a.at - b.at) });
  return (
    <Panel title="원본 설명" sub={s.name} onClose={onClose}>
      <FormField label="보이는 것" htmlFor="source-shows">
        <Input id="source-shows" placeholder="케이크 단면" value={s.shows} maxLength={120} onChange={(e) => onChange({ shows: e.target.value }, `shows-${s.id}`)} />
      </FormField>
      <FormField label="장면 종류" htmlFor="source-role">
        <Select id="source-role" value={s.role} onChange={(e) => onChange({ role: e.target.value as Role })} options={ROLE_IDS.map((r) => ({ value: r, label: ROLES[r] }))} />
      </FormField>
      <FormField label="손님이 궁금해할 점" htmlFor="source-ask">
        <Input id="source-ask" placeholder="딸기가 위에만 있나?" value={s.ask} maxLength={40} onChange={(e) => onChange({ ask: e.target.value }, `ask-${s.id}`)} />
      </FormField>
      <FormField label="자막으로 넣을 답" htmlFor="source-say">
        <Input id="source-say" placeholder="속에도 딸기가 한 줄." value={s.say} maxLength={22} onChange={(e) => onChange({ say: e.target.value }, `say-${s.id}`)} />
      </FormField>
      <div role="group" aria-label="원본 위에 끌어서 표시" className="flex flex-wrap gap-1.5">
        {(Object.keys(MARKS) as (keyof typeof MARKS)[]).map((m) => (
          <button key={m} type="button" aria-pressed={mark === m} onClick={() => onMark(mark === m ? null : m)} className={cn("press h-9 rounded-full px-3 text-sm font-semibold", mark === m ? "bg-ink text-white" : "border border-line hover:bg-subtle")}>
            {MARKS[m]} 표시
          </button>
        ))}
      </div>
      {s.kind === "video" && (
        <div className="space-y-2">
          <div className="-mx-3 flex">
            <Plain onClick={() => add("change")}>이 순간 추가</Plain>
            <Plain onClick={() => add("reveal")}>핵심 장면으로 지정</Plain>
          </div>
          {s.moments.map((m, i) =>
            m.kind === "sound" ? null : (
              <div key={`${m.kind}-${m.at}-${i}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                <Plain className="px-1! tabular-nums" onClick={() => video() && (video()!.currentTime = m.at)}>
                  {m.at}초
                </Plain>
                <Input aria-label={`${m.at}초에 보이는 것`} placeholder={MOMENTS[m.kind]} value={m.note} maxLength={60} onChange={(e) => moment(i, { note: e.target.value }, `moment-${s.id}-${i}`)} className="h-10!" />
                <button type="button" aria-label={`${m.at}초 표시 삭제`} onClick={() => onChange({ moments: s.moments.filter((_, n) => n !== i) })} className="press p-1 text-muted hover:text-ink">
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </div>
            ),
          )}
        </div>
      )}
      <div className="-mx-3 border-t border-line-soft pt-2">
        <Plain disabled={looking} onClick={onLook}>
          {looking ? "원본 분석 중" : "모든 원본 자동 분석"}
        </Plain>
        {look && (
          <p role={look.bad ? "alert" : "status"} className={cn("px-3 text-sm", look.bad ? "text-danger" : "text-muted")}>
            {look.text}
          </p>
        )}
      </div>
    </Panel>
  );
}

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
type Dot = { x: number; y: number };
const boxOf = (a: Dot, b: Dot): Box => ({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) });
const styleOf = (b: Box) => ({ left: pct(b.x0), top: pct(b.y0), width: pct(b.x1 - b.x0), height: pct(b.y1 - b.y0) });

/** 세로 화면(9:16)에 남는 자리와 자막 세 줄이 덮는 자리를 원본 위의 비율로 */
function guides(s: Source): { kept: Box; words: Box } {
  const frame = frameFor(s, "close");
  const p = place(frame, s.width, s.height);
  const back = (b: Box): Box => ({ x0: Math.max(0, (b.x0 - p.x) / p.w), x1: Math.min(1, (b.x1 - p.x) / p.w), y0: Math.max(0, (b.y0 - p.y) / p.h), y1: Math.min(1, (b.y1 - p.y) / p.h) });
  const tall = tallOf([{ size: "mid" }, { size: "big" }, { size: "small" }]);
  const top = spotFor(s, frame, tall).place === "top";
  return { kept: back({ x0: 0, x1: W, y0: 0, y1: H }), words: back({ x0: SAFE.side, x1: W - SAFE.side, y0: top ? SAFE.top : SAFE.bottom - tall, y1: top ? SAFE.top + tall : SAFE.bottom }) };
}

/** 원본 위를 끌어 네모를 그린다 */
export function Marker({ source: s, mark, onMark }: { source: Source; mark: "subject" | "point"; onMark: (b: Box) => void }) {
  const [draft, setDraft] = useState<Box | null>(null);
  const start = useRef<Dot | null>(null);
  const at = (e: PointerEvent<HTMLElement>): Dot => {
    const r = e.currentTarget.getBoundingClientRect();
    const in01 = (n: number) => round2(Math.min(1, Math.max(0, n)));
    return { x: in01((e.clientX - r.left) / r.width), y: in01((e.clientY - r.top) / r.height) };
  };
  const shown = { subject: s.subject, point: s.point, [mark]: draft ?? s[mark] };
  const { kept, words } = guides({ ...s, ...shown });
  return (
    <div
      data-marker
      className="absolute inset-0 cursor-crosshair touch-none overflow-hidden select-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = at(e);
      }}
      onPointerMove={(e) => start.current && setDraft(boxOf(start.current, at(e)))}
      onPointerUp={() => {
        start.current = null;
        if (draft && draft.x1 - draft.x0 > 0.03 && draft.y1 - draft.y0 > 0.03) onMark(draft);
        setDraft(null);
      }}
    >
      <span className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]" style={styleOf(kept)}>
        <span className="absolute top-1 left-1 rounded-print bg-ink/80 px-1.5 text-xs font-semibold text-white">릴스에 남는 자리</span>
      </span>
      <span className="pointer-events-none absolute grid place-items-center bg-white/35" style={styleOf(words)}>
        <span className="rounded-print bg-ink/80 px-1.5 text-xs font-semibold text-white">자막 자리</span>
      </span>
      {(["subject", "point"] as const).map((k) => (
        <span key={k} aria-hidden className={cn("pointer-events-none absolute", k === mark ? "border-2 border-brand-500" : "border border-dashed border-white")} style={styleOf(shown[k])} />
      ))}
    </div>
  );
}
