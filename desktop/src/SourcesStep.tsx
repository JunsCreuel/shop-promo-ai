import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import type { Brief } from "@/lib/reels/brief";
import { H, W, place, type Box } from "@/lib/reels/edit";
import { tallOf } from "@/lib/reels/facts";
import { MOMENTS, ROLES, ROLE_IDS, SAFE, frameFor, spotFor, type Moment, type Role, type Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { BriefPanel } from "./BriefPanel";
import { Tabs, TextButton, Title } from "./fields";
import { MAX_SOURCES, mediaUrl, type Project } from "./project";

type StepProps = {
  project: Project;
  lost: readonly string[];
  adding: boolean;
  looking: boolean;
  note: { bad: boolean; text: string } | null;
  onAdd: () => void;
  onLook: () => void;
  onPlan: () => void;
  onShowPlans: () => void;
  onBrief: (part: Partial<Brief>, key: string) => void;
  onSource: (id: string, part: Partial<Source>, key?: string) => void;
  onDrop: (id: string) => void;
};
const TABS = { source: "선택한 자료", brief: "홍보 정보" } as const;

/** 1단계: 원본을 크게 보고 고른 것만 자세히 적는다 */
export function SourcesStep({ project, lost, adding, looking, note, onAdd, onLook, onPlan, onShowPlans, onBrief, onSource, onDrop }: StepProps) {
  const { sources, plans } = project;
  const [id, setId] = useState("");
  const [tab, setTab] = useState<keyof typeof TABS>("source");
  const now = sources.find((s) => s.id === id) ?? sources[0];
  const ready = sources.length > 0 && Boolean(project.brief.shop.trim());
  return (
    <div className="flex h-full">
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-3">
          <Button variant="secondary" size="sm" loading={adding} disabled={adding || sources.length >= MAX_SOURCES} onClick={onAdd}>
            사진 · 영상 넣기
          </Button>
          <Button variant="secondary" size="sm" loading={looking} disabled={looking || !sources.length} onClick={onLook}>
            원본 자동으로 살펴보기
          </Button>
          {note && !note.bad && <span className="text-sm text-muted tabular-nums">{note.text}</span>}
          <div className="ml-auto flex gap-2">
            {plans.length > 0 && (
              <Button variant="secondary" size="sm" disabled={!ready} onClick={onPlan}>
                편집안 다시 만들기
              </Button>
            )}
            <Button size="sm" disabled={!ready} onClick={plans.length ? onShowPlans : onPlan}>
              {plans.length ? "편집안 보기" : "편집안 만들기"}
            </Button>
          </div>
        </div>
        {(note?.bad || lost.length > 0) && (
          <Notice tone="danger" className="mx-4 mb-3">
            {note?.bad ? note.text : `작업 폴더에서 파일을 찾지 못했어요: ${lost.join(", ")}`}
          </Notice>
        )}
        {now ? (
          <>
            <Viewer key={now.id} project={project.id} source={now} onChange={(part, key) => onSource(now.id, part, key)} />
            <ul aria-label="자료" className="flex shrink-0 gap-2 overflow-x-auto border-t border-line-soft p-3">
              {sources.map((s) => (
                <li key={s.id} className="shrink-0">
                  <button type="button" aria-label={`${s.shows || s.name} 보기`} aria-current={s.id === now.id || undefined} onClick={() => setId(s.id)} className={cn("press relative block h-24 w-[54px] overflow-hidden rounded-print border-2", s.id === now.id ? "border-brand-500" : "border-transparent")}>
                    <img src={s.thumb} alt="" className="h-full w-full object-cover" />
                    {s.kind === "video" && <span className="absolute inset-x-0 bottom-0 bg-ink/70 text-center text-xs text-white tabular-nums">{Math.round(s.length)}초</span>}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <button type="button" onClick={onAdd} className="press m-4 flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-line text-base font-semibold hover:border-brand-500">
            <Icon name="plus" className="h-8 w-8" />
            사진 · 영상 넣기
          </button>
        )}
      </section>
      <aside className="flex w-80 shrink-0 flex-col border-l border-line-soft">
        <Tabs label="자료 화면 오른쪽" tabs={TABS} now={now ? tab : "brief"} onPick={setTab} />
        <div className="min-h-0 flex-1 overflow-y-auto">{now && tab === "source" ? <SourceDetail key={now.id} source={now} onChange={(part, key) => onSource(now.id, part, key)} onDrop={() => onDrop(now.id)} /> : <BriefPanel brief={project.brief} onBrief={onBrief} />}</div>
      </aside>
    </div>
  );
}

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** 큰 화면. 구도 조정을 켜면 릴스에 남는 자리와 자막이 덮는 자리를 보이고, 끌어서 표시한다 */
function Viewer({ project, source: s, onChange }: { project: string; source: Source; onChange: (part: Partial<Source>, key?: string) => void }) {
  const [fix, setFix] = useState(false);
  const [mark, setMark] = useState<"subject" | "point">("point");
  const [at, setAt] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const url = mediaUrl(project, s.id);
  const ratio = s.width / s.height;
  const add = (kind: "change" | "reveal") => {
    const m: Moment = { at: round2(video.current?.currentTime ?? 0), kind, note: "" };
    onChange({ moments: [...s.moments.filter((x) => kind !== "reveal" || x.kind !== "reveal"), m].sort((a, b) => a.at - b.at) });
  };
  return (
    <>
      <div className="grid min-h-0 flex-1 place-items-center bg-subtle p-4 [container-type:size]">
        <div className="relative" style={{ aspectRatio: ratio, width: `min(100cqw, calc(100cqh * ${ratio}))` }}>
          <Marker source={s} mark={fix ? mark : null} onMark={(box) => onChange({ [mark]: box })}>
            {s.kind === "video" ? <video ref={video} id="source-video" src={url} muted preload="auto" onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} className="block h-full w-full" /> : <img src={url} alt={s.shows || s.name} draggable={false} className="block h-full w-full" />}
          </Marker>
        </div>
      </div>
      <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-t border-line-soft px-4 py-1">
        {s.kind === "video" && (
          <>
            <input
              type="range"
              aria-label="영상 위치"
              min={0}
              max={s.length}
              step={0.05}
              value={at}
              onChange={(e) => {
                setAt(Number(e.target.value));
                if (video.current) video.current.currentTime = Number(e.target.value);
              }}
              className="min-w-40 flex-1 accent-ink"
            />
            <span className="w-24 text-sm text-muted tabular-nums">
              {at.toFixed(1)} / {s.length}초
            </span>
            <TextButton onClick={() => add("change")}>이 순간 추가</TextButton>
            <TextButton onClick={() => add("reveal")}>핵심 장면으로</TextButton>
          </>
        )}
        <div className="ml-auto flex items-center gap-2" role="group" aria-label="구도">
          {fix &&
            (["point", "subject"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mark === m} onClick={() => setMark(m)} className={cn("press h-9 rounded-full border px-3 text-sm font-semibold", mark === m ? "border-brand-500 bg-brand-50" : "border-line text-muted")}>
                {m === "point" ? "가리면 안 되는 곳" : "상품 전체"}
              </button>
            ))}
          <Button variant="secondary" size="sm" aria-pressed={fix} onClick={() => setFix((v) => !v)}>
            {fix ? "구도 조정 끝내기" : "구도 조정"}
          </Button>
        </div>
      </div>
    </>
  );
}

/** 오른쪽: 고른 자료 하나 */
function SourceDetail({ source: s, onChange, onDrop }: { source: Source; onChange: (part: Partial<Source>, key?: string) => void; onDrop: () => void }) {
  const moment = (i: number, part: Partial<Moment>, key?: string) => onChange({ moments: s.moments.map((m, n) => (n === i ? { ...m, ...part } : m)) }, key);
  const jump = (at: number) => {
    const el = document.getElementById("source-video");
    if (el instanceof HTMLVideoElement) el.currentTime = at;
  };
  const sounds = s.moments.filter((m) => m.kind === "sound").length;
  return (
    <div className="space-y-6 p-5">
      <section className="space-y-1">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 text-sm font-semibold break-all">{s.name}</p>
          <button type="button" aria-label={`${s.name} 빼기`} onClick={onDrop} className="press p-1 text-muted hover:text-ink">
            <Icon name="trash" />
          </button>
        </div>
        <p className="text-sm text-muted">{s.kind === "photo" ? "사진" : `영상 ${s.length}초 · ${s.hasSound ? "소리 있음" : "소리 없음"}${s.still ? " · 거의 움직이지 않음" : ""}`}</p>
      </section>
      <section className="space-y-3">
        <Select aria-label="장면 종류" value={s.role} onChange={(e) => onChange({ role: e.target.value as Role })} options={ROLE_IDS.map((r) => ({ value: r, label: ROLES[r] }))} />
        <Input aria-label="보이는 것" placeholder="보이는 것" value={s.shows} maxLength={120} onChange={(e) => onChange({ shows: e.target.value }, `shows-${s.id}`)} />
      </section>
      <details className="group" open={Boolean(s.ask || s.say)}>
        <summary className="cursor-pointer text-base font-bold">궁금한 점과 답</summary>
        <div className="mt-3 space-y-3">
          <Input aria-label="손님의 궁금한 점" placeholder="손님의 궁금한 점" value={s.ask} maxLength={40} onChange={(e) => onChange({ ask: e.target.value }, `ask-${s.id}`)} />
          <Input aria-label="화면에 붙일 답" placeholder="화면에 붙일 답" value={s.say} maxLength={22} onChange={(e) => onChange({ say: e.target.value }, `say-${s.id}`)} />
        </div>
      </details>
      {s.kind === "video" && (
        <section className="space-y-3">
          <Title>장면이 바뀌는 순간</Title>
          {s.moments.map((m, i) =>
            m.kind === "sound" ? null : (
              <div key={`${m.kind}-${m.at}-${i}`} className="space-y-2 rounded-card border border-line-soft p-3">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => jump(m.at)} className="press rounded-btn py-1 text-sm font-semibold tabular-nums hover:bg-subtle">
                    {m.at}초
                  </button>
                  <span className={cn("text-sm", m.kind === "reveal" ? "font-semibold text-brand-700" : "text-muted")}>{m.kind === "reveal" ? "핵심 장면" : MOMENTS[m.kind]}</span>
                  <button type="button" aria-label={`${m.at}초 빼기`} onClick={() => onChange({ moments: s.moments.filter((_, n) => n !== i) })} className="press ml-auto p-1 text-muted hover:text-ink">
                    <Icon name="x" className="h-4 w-4" />
                  </button>
                </div>
                <Input aria-label={`${m.at}초에 보이는 것`} placeholder="보이는 것" value={m.note} maxLength={60} onChange={(e) => moment(i, { note: e.target.value }, `moment-${s.id}-${i}`)} />
                <Select aria-label={`${m.at}초 장면 종류`} value={m.role ?? (m.kind === "reveal" ? s.role : "action")} onChange={(e) => moment(i, { role: e.target.value as Role })} options={ROLE_IDS.map((r) => ({ value: r, label: ROLES[r] }))} />
              </div>
            ),
          )}
          {sounds > 0 && <p className="text-sm text-muted">소리가 커지는 순간 {sounds}곳</p>}
        </section>
      )}
    </div>
  );
}

type Spot = { x: number; y: number };
const boxOf = (a: Spot, b: Spot): Box => ({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) });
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

/** 원본 위를 끌어 네모를 그린다 (mark 가 null 이면 보기만) */
function Marker({ source: s, mark, onMark, children }: { source: Source; mark: "subject" | "point" | null; onMark: (b: Box) => void; children: ReactNode }) {
  const [draft, setDraft] = useState<Box | null>(null);
  const start = useRef<Spot | null>(null);
  const at = (e: PointerEvent<HTMLElement>): Spot => {
    const r = e.currentTarget.getBoundingClientRect();
    const in01 = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 100) / 100;
    return { x: in01((e.clientX - r.left) / r.width), y: in01((e.clientY - r.top) / r.height) };
  };
  if (!mark) return <div className="h-full overflow-hidden rounded-print bg-ink">{children}</div>;
  const shown = { subject: s.subject, point: s.point, [mark]: draft ?? s[mark] };
  const { kept, words } = guides({ ...s, ...shown });
  return (
    <div
      data-marker
      className="relative h-full cursor-crosshair touch-none overflow-hidden rounded-print bg-ink select-none"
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
      <span className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]" style={styleOf(kept)}>
        <span className="absolute top-1 left-1 rounded-print bg-ink/80 px-1.5 text-xs font-semibold text-white">릴스에 남는 자리</span>
      </span>
      <span className="pointer-events-none absolute grid place-items-center bg-white/35" style={styleOf(words)}>
        <span className="rounded-print bg-ink/80 px-1.5 text-xs font-semibold text-white">자막 자리</span>
      </span>
      {(["subject", "point"] as const).map((k) => (
        <span key={k} aria-hidden className={cn("pointer-events-none absolute", k === "point" ? "border-2 border-brand-500" : "border border-dashed border-white")} style={styleOf(shown[k])} />
      ))}
    </div>
  );
}
