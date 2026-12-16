import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { GOALS, GOAL_IDS, type Brief, type Goal } from "@/lib/reels/brief";
import type { Box } from "@/lib/reels/edit";
import { REEL_INDUSTRIES, REEL_INDUSTRY_IDS, type ReelIndustry } from "@/lib/reels/refs";
import { MOMENTS, ROLES, ROLE_IDS, type Role, type Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { TextButton, Title } from "./fields";
import { MAX_SOURCES, mediaUrl, type Project } from "./project";

/** 왼쪽: 홍보 정보 (어느 단계에서나 고칠 수 있다) */
export function BriefPanel({ brief, onBrief }: { brief: Brief; onBrief: (part: Partial<Brief>, key: string) => void }) {
  const goal = GOALS[brief.goal];
  const field = (key: keyof Brief, label: string, placeholder = "") => (
    <FormField label={label} htmlFor={`brief-${key}`}>
      <Input id={`brief-${key}`} value={brief[key]} placeholder={placeholder} maxLength={key === "shop" ? 40 : 60} onChange={(e) => onBrief({ [key]: e.target.value }, `brief-${key}`)} />
    </FormField>
  );
  return (
    <div className="space-y-4 p-5">
      <Title>홍보 정보</Title>
      <FormField label="홍보 목적" htmlFor="brief-goal">
        <Select id="brief-goal" value={brief.goal} onChange={(e) => onBrief({ goal: e.target.value as Goal }, "")} options={GOAL_IDS.map((id) => ({ value: id, label: GOALS[id].label }))} />
      </FormField>
      <FormField label="업종" htmlFor="brief-industry">
        <Select id="brief-industry" value={brief.industry} onChange={(e) => onBrief({ industry: e.target.value as ReelIndustry }, "")} options={REEL_INDUSTRY_IDS.map((id) => ({ value: id, label: REEL_INDUSTRIES[id].label }))} />
      </FormField>
      {field("shop", "가게 이름")}
      {field("product", "상품 이름", "딸기 생크림 케이크")}
      <FormField label="가격" htmlFor="brief-price">
        <Textarea id="brief-price" rows={2} value={brief.price} maxLength={200} placeholder="1호 32,000원" onChange={(e) => onBrief({ price: e.target.value }, "brief-price")} />
      </FormField>
      {field("until", "기한", "12월 20일까지")}
      {goal.word && field("contact", goal.channel, "DM · 네이버 예약 · 전화번호")}
      {field("address", "위치")}
      {field("hours", "영업시간")}
      <FormField label="그 밖에 알릴 내용" htmlFor="brief-notice">
        <Textarea id="brief-notice" rows={4} value={brief.notice} maxLength={2000} onChange={(e) => onBrief({ notice: e.target.value }, "brief-notice")} />
      </FormField>
    </div>
  );
}

type StepProps = {
  project: Project;
  lost: readonly string[];
  adding: boolean;
  looking: boolean;
  note: { bad: boolean; text: string } | null;
  onAdd: () => void;
  onLook: () => void;
  onPlan: () => void;
  onSource: (id: string, part: Partial<Source>, key?: string) => void;
  onDrop: (id: string) => void;
};

/** 1단계: 원본에 무엇이 보이는지 */
export function SourcesStep({ project, lost, adding, looking, note, onAdd, onLook, onPlan, onSource, onDrop }: StepProps) {
  const { sources } = project;
  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" loading={adding} disabled={adding || sources.length >= MAX_SOURCES} onClick={onAdd}>
          사진 · 영상 넣기
        </Button>
        <Button variant="secondary" size="sm" loading={looking} disabled={looking || !sources.length} onClick={onLook}>
          원본 자동으로 살펴보기
        </Button>
        {note && !note.bad && <span className="text-sm text-muted tabular-nums">{note.text}</span>}
        <Button className="ml-auto" disabled={!sources.length || !project.brief.shop.trim()} onClick={onPlan}>
          편집안 만들기
        </Button>
      </div>
      {(note?.bad || lost.length > 0) && (
        <Notice tone="danger" className="mt-4">
          {note?.bad ? note.text : `작업 폴더에서 파일을 찾지 못했어요: ${lost.join(", ")}`}
        </Notice>
      )}
      {!sources.length && (
        <button type="button" onClick={onAdd} className="press mt-6 flex h-72 w-full flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-line text-base font-semibold hover:border-brand-500">
          <Icon name="plus" className="h-8 w-8" />
          사진 · 영상 넣기
        </button>
      )}
      <ul className="mt-6 space-y-4">
        {sources.map((s) => (
          <SourceCard key={s.id} project={project.id} source={s} onChange={(part, key) => onSource(s.id, part, key)} onDrop={() => onDrop(s.id)} />
        ))}
      </ul>
    </div>
  );
}

function SourceCard({ project, source: s, onChange, onDrop }: { project: string; source: Source; onChange: (part: Partial<Source>, key?: string) => void; onDrop: () => void }) {
  const [mark, setMark] = useState<"subject" | "point">("point");
  const video = useRef<HTMLVideoElement>(null);
  const url = mediaUrl(project, s.id);
  const addMoment = () => {
    const at = Math.round((video.current?.currentTime ?? 0) * 100) / 100;
    onChange({ moments: [...s.moments.filter((m) => m.kind !== "reveal"), { at, kind: "reveal" as const, note: "" }].sort((a, b) => a.at - b.at) });
  };
  return (
    <li className="flex gap-5 rounded-card border border-line-soft p-4">
      <div className="w-52 shrink-0 space-y-2">
        <Marker source={s} mark={mark} onMark={(box) => onChange({ [mark]: box })}>
          {s.kind === "video" ? <video ref={video} src={url} muted preload="auto" className="block w-full" /> : <img src={url} alt={s.shows || s.name} draggable={false} className="block w-full" />}
        </Marker>
        {s.kind === "video" && (
          <input
            type="range"
            aria-label="영상 위치"
            min={0}
            max={s.length}
            step={0.05}
            defaultValue={0}
            onChange={(e) => {
              if (video.current) video.current.currentTime = Number(e.target.value);
            }}
            className="w-full accent-ink"
          />
        )}
        <div className="grid grid-cols-2 gap-1 text-xs font-semibold" role="radiogroup" aria-label="끌어서 표시할 자리">
          {(["point", "subject"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mark === m} onClick={() => setMark(m)} className={cn("press rounded-btn border px-1 py-1.5", mark === m ? "border-brand-500 bg-brand-50" : "border-line text-muted")}>
              {m === "point" ? "가리면 안 되는 곳" : "상품 전체"}
            </button>
          ))}
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex items-center gap-2">
          <p className="min-w-0 truncate text-sm font-semibold">{s.name}</p>
          <span className="shrink-0 text-sm text-muted">{s.kind === "photo" ? "사진" : `영상 ${s.length}초 · ${s.hasSound ? "소리 있음" : "소리 없음"}${s.still ? " · 거의 움직이지 않음" : ""}`}</span>
          <button type="button" aria-label={`${s.name} 빼기`} onClick={onDrop} className="press ml-auto p-1 text-muted hover:text-ink">
            <Icon name="trash" />
          </button>
        </div>
        <div className="grid grid-cols-[180px_1fr] gap-3">
          <Select aria-label="장면 종류" value={s.role} onChange={(e) => onChange({ role: e.target.value as Role })} options={ROLE_IDS.map((r) => ({ value: r, label: ROLES[r] }))} />
          <Input aria-label="보이는 것" placeholder="보이는 것" value={s.shows} maxLength={120} onChange={(e) => onChange({ shows: e.target.value }, `shows-${s.id}`)} />
          <Input aria-label="손님의 궁금한 점" placeholder="손님의 궁금한 점" value={s.ask} maxLength={40} onChange={(e) => onChange({ ask: e.target.value }, `ask-${s.id}`)} className="col-span-2" />
          <Input aria-label="화면에 붙일 답" placeholder="화면에 붙일 답" value={s.say} maxLength={22} onChange={(e) => onChange({ say: e.target.value }, `say-${s.id}`)} className="col-span-2" />
        </div>
        {s.kind === "video" && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {s.moments.map((m, i) => (
              <button key={`${m.kind}-${m.at}`} type="button" title="빼기" onClick={() => onChange({ moments: s.moments.filter((_, n) => n !== i) })} className={cn("press rounded-full border px-3 py-1 tabular-nums", m.kind === "reveal" ? "border-brand-500 bg-brand-50" : "border-line text-body")}>
                {MOMENTS[m.kind]} {m.at}초 ×
              </button>
            ))}
            <TextButton onClick={addMoment}>지금 화면에서 드러남</TextButton>
          </div>
        )}
      </div>
    </li>
  );
}

type Spot = { x: number; y: number };
const boxOf = (a: Spot, b: Spot): Box => ({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) });

/** 원본 위를 끌어 네모를 그린다 */
function Marker({ source: s, mark, onMark, children }: { source: Source; mark: "subject" | "point"; onMark: (b: Box) => void; children: ReactNode }) {
  const [draft, setDraft] = useState<Box | null>(null);
  const start = useRef<Spot | null>(null);
  const at = (e: PointerEvent<HTMLElement>): Spot => {
    const r = e.currentTarget.getBoundingClientRect();
    const in01 = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 100) / 100;
    return { x: in01((e.clientX - r.left) / r.width), y: in01((e.clientY - r.top) / r.height) };
  };
  const shown = { subject: s.subject, point: s.point, ...(draft ? { [mark]: draft } : {}) };
  return (
    <div
      className="relative cursor-crosshair touch-none overflow-hidden rounded-print bg-ink select-none"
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
      {children}
      {(["subject", "point"] as const).map((k) => (
        <span key={k} aria-hidden className={cn("pointer-events-none absolute", k === "point" ? "border-2 border-brand-500" : "border border-dashed border-white")} style={{ left: `${shown[k].x0 * 100}%`, top: `${shown[k].y0 * 100}%`, width: `${(shown[k].x1 - shown[k].x0) * 100}%`, height: `${(shown[k].y1 - shown[k].y0) * 100}%` }} />
      ))}
    </div>
  );
}
