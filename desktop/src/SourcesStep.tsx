import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { GOALS, missingOf, priceLines, type Brief } from "@/lib/reels/brief";
import { H, W, place, type Box } from "@/lib/reels/edit";
import { tallOf } from "@/lib/reels/facts";
import { focusOf } from "@/lib/reels/focus";
import { MOMENTS, ROLES, ROLE_IDS, SAFE, frameFor, spotFor, type Moment, type Role, type Source } from "@/lib/reels/source";
import { viewsOf } from "@/lib/reels/views";
import { cn } from "@/lib/utils/cn";
import { BriefPanel } from "./BriefPanel";
import { Heading, LineInput, LinkRow, TextButton } from "./fields";
import { Mark } from "./icons";
import { MAX_SOURCES, mediaUrl, type Project } from "./project";

type StepProps = {
  project: Project;
  /** 고른 자료 */
  picked: string;
  onPick: (id: string) => void;
  /** 이번 홍보에 쓰는 참고 영상 수 */
  refs: number;
  lost: readonly string[];
  adding: boolean;
  looking: boolean;
  note: { bad: boolean; text: string } | null;
  onAdd: () => void;
  onLook: () => void;
  onRefs: () => void;
  onFocus: (focus: string) => void;
  onBrief: (part: Partial<Brief>, key: string) => void;
  onSource: (id: string, part: Partial<Source>, key?: string) => void;
  onDrop: (id: string) => void;
};

/** 1단계: 왼쪽에서 원본을 크게 보고, 오른쪽에서 이번 홍보와 고른 자료를 확인한다 */
export function SourcesStep({ project, picked, onPick, refs, lost, adding, looking, note, onAdd, onLook, onRefs, onFocus, onBrief, onSource, onDrop }: StepProps) {
  const { sources, brief, focus } = project;
  /** 예약 정보 수정 중. 빈 글 = 첫 칸 */
  const [field, setField] = useState<string | null>(null);
  const [fix, setFix] = useState(false);
  const [detail, setDetail] = useState(false);
  const now = sources.find((s) => s.id === picked) ?? sources[0];
  useEffect(() => {
    if (field) document.getElementById(`brief-${field}`)?.focus();
  }, [field]);
  return (
    <div className="flex h-full">
      <section aria-label="사진과 영상" className="flex min-w-0 flex-1 flex-col gap-4 bg-subtle p-4 @min-[1200px]:p-6">
        <Heading
          count={sources.length}
          aside={
            now && (
              <>
                {note && !note.bad && <span className="mr-2 text-sm text-muted tabular-nums">{note.text}</span>}
                <Button variant="ghost" size="sm" loading={looking} disabled={looking} onClick={onLook}>
                  자료 자동 분석
                </Button>
                <Button variant="ghost" size="sm" aria-pressed={fix} className={cn(fix && "bg-line-soft! text-ink!")} onClick={() => setFix((v) => !v)}>
                  <Mark name="full" className="h-4 w-4" />
                  {fix ? "구도 조정 끝내기" : "구도 조정"}
                </Button>
              </>
            )
          }
        >
          사진과 영상
        </Heading>
        {(note?.bad || lost.length > 0) && (
          <Notice tone="danger" className="bg-surface">
            {note?.bad ? note.text : `작업 폴더에서 파일을 찾지 못했어요: ${lost.join(", ")}`}
          </Notice>
        )}
        {now ? (
          <>
            <Viewer key={now.id} project={project.id} source={now} fix={fix} onChange={(part, key) => onSource(now.id, part, key)} />
            <ul aria-label="자료" className="-m-1 flex shrink-0 items-center gap-3 overflow-x-auto p-1">
              {sources.map((s) => (
                <li key={s.id} className="shrink-0">
                  <button type="button" aria-label={`${s.shows || s.name} 보기`} aria-current={s.id === now.id || undefined} title={s.shows || s.name} onClick={() => onPick(s.id)} className={cn("press relative block h-20 w-28 overflow-hidden rounded-card border-[3px] bg-ink bg-clip-padding", s.id === now.id ? "border-brand-500" : "border-transparent")}>
                    <img src={s.kind === "photo" ? mediaUrl(project.id, s.id) : s.thumb} alt="" className="h-full w-full object-cover" />
                    {s.kind === "video" && <span className="absolute right-1 bottom-1 rounded-print bg-ink/80 px-1.5 text-xs text-white tabular-nums">{Math.round(s.length)}초</span>}
                  </button>
                </li>
              ))}
              <li className="shrink-0">
                <Button variant="ghost" loading={adding} disabled={adding || sources.length >= MAX_SOURCES} title={sources.length >= MAX_SOURCES ? `자료 최대 ${MAX_SOURCES}개` : undefined} onClick={onAdd}>
                  {!adding && <Icon name="plus" />}
                  사진 · 영상 추가
                </Button>
              </li>
            </ul>
          </>
        ) : (
          <button type="button" disabled={adding} onClick={onAdd} className="press flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-line bg-surface text-base font-semibold hover:border-brand-500">
            <Icon name="plus" className="h-8 w-8" />
            {adding ? "사진 · 영상 여는 중" : "사진 · 영상 추가"}
          </button>
        )}
      </section>
      <aside className="flex w-80 shrink-0 flex-col overflow-y-auto p-4 @min-[1200px]:w-96 @min-[1200px]:p-6">
        {field !== null ? (
          <section className="space-y-4">
            <Heading
              aside={
                <Button variant="secondary" size="sm" onClick={() => setField(null)}>
                  입력 완료
                </Button>
              }
            >
              {GOALS[brief.goal].info}
            </Heading>
            <div onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && e.target instanceof HTMLInputElement && setField(null)}>
              <BriefPanel brief={brief} onBrief={onBrief} />
            </div>
          </section>
        ) : (
          <>
            <BriefRows brief={brief} onEdit={setField} />
            <section className="mt-8 space-y-2">
              <div className="flex items-baseline gap-2">
                <h2 className="font-display text-xl font-bold">강조할 부분</h2>
                <span className="text-sm text-muted">선택</span>
              </div>
              <LineInput label="강조할 부분" placeholder="케이크 안쪽 딸기" value={focus} maxLength={60} onChange={onFocus} />
              <FocusState focus={focus} sources={sources} />
            </section>
            {now && <SourceDetail key={now.id} source={now} open={detail} onOpen={setDetail} onChange={(part, key) => onSource(now.id, part, key)} onDrop={() => onDrop(now.id)} />}
            <div className="mt-auto pt-8">
              <LinkRow icon={<Mark name="bookmark" />} label="참고 영상" state={refs ? `${refs}개 반영` : undefined} add={!refs} onClick={onRefs} />
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function FocusState({ focus, sources }: { focus: string; sources: readonly Source[] }) {
  if (!focus.trim() || !sources.length) return null;
  const hit = focusOf(focus, sources.flatMap(viewsOf));
  return (
    <p role="status" className={cn("text-sm", hit ? "text-muted" : "text-danger")}>
      {hit ? `사용할 자료: ${hit.label}` : "맞는 자료 없음 · 자료의 '보이는 것' 확인"}
    </p>
  );
}

/** 이번 홍보의 요약. 빈 칸은 그 자리에서 추가한다 */
function BriefRows({ brief, onEdit }: { brief: Brief; onEdit: (field: string) => void }) {
  const goal = GOALS[brief.goal];
  const missing = missingOf(brief).map((m) => m.key);
  const rows: [keyof Brief, string, string][] = [
    ...(missing.includes("shop") ? ([["shop", "가게 이름", ""]] as [keyof Brief, string, string][]) : []),
    ["product", "상품명", brief.product],
    ["price", "가격", priceLines(brief).join("\n")],
    ["until", goal.until, brief.until],
    ...(goal.word ? ([["contact", goal.channel, brief.contact]] as [keyof Brief, string, string][]) : brief.goal === "visit" ? ([["address", goal.channel, brief.address]] as [keyof Brief, string, string][]) : []),
  ];
  return (
    <section>
      <Heading
        aside={
          <Button variant="ghost" size="sm" onClick={() => onEdit("goal")}>
            <Icon name="edit" className="h-4 w-4" />
            수정
          </Button>
        }
      >
        {goal.info}
      </Heading>
      <dl className="mt-2 divide-y divide-line-soft">
        {rows.map(([key, label, value]) => (
          <div key={key} className="grid min-h-12 grid-cols-[96px_1fr] items-center gap-2 py-1">
            <dt className="text-sm text-body">{label}</dt>
            <dd className="min-w-0">
              {value.trim() ? (
                <span className="block text-base font-semibold break-keep whitespace-pre-line">{value.trim()}</span>
              ) : (
                <button type="button" onClick={() => onEdit(key)} className="press flex min-h-10 items-center gap-1 text-base font-semibold text-brand-700 hover:text-brand-800">
                  <Icon name="plus" className="h-4 w-4" />
                  {label} 추가
                </button>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** 큰 화면. 구도 조정을 켜면 릴스에 남는 자리와 자막이 덮는 자리를 보이고, 끌어서 표시한다 */
function Viewer({ project, source: s, fix, onChange }: { project: string; source: Source; fix: boolean; onChange: (part: Partial<Source>, key?: string) => void }) {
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
      <div className="grid min-h-0 flex-1 place-items-center [container-type:size]">
        <div className="relative" style={{ aspectRatio: ratio, width: `min(100cqw, calc(100cqh * ${ratio}))` }}>
          <Marker source={s} mark={fix ? mark : null} onMark={(box) => onChange({ [mark]: box })}>
            {s.kind === "video" ? <video ref={video} id="source-video" src={url} muted preload="auto" onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} className="block h-full w-full" /> : <img src={url} alt={s.shows || s.name} draggable={false} className="block h-full w-full" />}
          </Marker>
        </div>
      </div>
      {(s.kind === "video" || fix) && (
        <div className="flex min-h-10 shrink-0 flex-wrap items-center gap-2">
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
                className="min-w-40 flex-1 accent-brand-500"
              />
              <span className="text-sm whitespace-nowrap text-body tabular-nums">
                {at.toFixed(1)} / {s.length}초
              </span>
              <TextButton onClick={() => add("change")}>이 순간 추가</TextButton>
              <TextButton onClick={() => add("reveal")}>핵심 장면으로 지정</TextButton>
            </>
          )}
          {fix && (
            <div className="ml-auto flex items-center gap-2" role="group" aria-label="끌어서 표시할 곳">
              {(["point", "subject"] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mark === m} onClick={() => setMark(m)} className={cn("press h-10 rounded-full bg-surface px-3 text-sm font-semibold", mark === m ? "border-2 border-brand-500 text-ink" : "border border-line text-body")}>
                  {m === "point" ? "자막이 가리면 안 되는 곳" : "상품 전체"}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** 오른쪽: 고른 자료 하나 */
function SourceDetail({ source: s, open, onOpen, onChange, onDrop }: { source: Source; open: boolean; onOpen: (open: boolean) => void; onChange: (part: Partial<Source>, key?: string) => void; onDrop: () => void }) {
  const moment = (i: number, part: Partial<Moment>, key?: string) => onChange({ moments: s.moments.map((m, n) => (n === i ? { ...m, ...part } : m)) }, key);
  const jump = (at: number) => {
    const el = document.getElementById("source-video");
    if (el instanceof HTMLVideoElement) el.currentTime = at;
  };
  const sounds = s.moments.filter((m) => m.kind === "sound").length;
  return (
    <details open={open} onToggle={(e) => onOpen(e.currentTarget.open)} className="mt-8 border-t border-line-soft pt-4">
      <summary className="cursor-pointer rounded-btn py-1 text-base font-bold">선택한 자료</summary>
      <div className="mt-3 space-y-6">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-semibold break-all">{s.name}</p>
            <p className="text-sm text-muted">{s.kind === "photo" ? "사진" : `영상 ${s.length}초 · ${s.hasSound ? "소리 있음" : "소리 없음"}${s.still ? " · 움직임 거의 없음" : ""}`}</p>
          </div>
          <TextButton onClick={onDrop}>자료 삭제</TextButton>
        </div>
        <FormField label="장면 종류" htmlFor="source-role">
          <Select id="source-role" value={s.role} onChange={(e) => onChange({ role: e.target.value as Role })} options={ROLE_IDS.map((r) => ({ value: r, label: ROLES[r] }))} />
        </FormField>
        <FormField label="보이는 것" htmlFor="source-shows">
          <Input id="source-shows" placeholder="케이크 단면" value={s.shows} maxLength={120} onChange={(e) => onChange({ shows: e.target.value }, `shows-${s.id}`)} />
        </FormField>
        <FormField label="손님이 궁금해할 점" htmlFor="source-ask">
          <Input id="source-ask" placeholder="딸기가 위에만 있나?" value={s.ask} maxLength={40} onChange={(e) => onChange({ ask: e.target.value }, `ask-${s.id}`)} />
        </FormField>
        <FormField label="화면에 넣을 답" htmlFor="source-say">
          <Input id="source-say" placeholder="속에도 딸기가 한 줄." value={s.say} maxLength={22} onChange={(e) => onChange({ say: e.target.value }, `say-${s.id}`)} />
        </FormField>
        {s.kind === "video" && (
          <section className="space-y-3">
            <h3 className="text-base font-bold">장면이 바뀌는 순간</h3>
            {s.moments.map((m, i) =>
              m.kind === "sound" ? null : (
                <div key={`${m.kind}-${m.at}-${i}`} className="space-y-2 border-t border-line-soft pt-3">
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => jump(m.at)} className="press rounded-btn py-1 text-sm font-semibold tabular-nums hover:bg-subtle">
                      {m.at}초
                    </button>
                    <span className={cn("text-sm", m.kind === "reveal" ? "font-semibold text-brand-700" : "text-muted")}>{MOMENTS[m.kind]}</span>
                    <button type="button" aria-label={`${m.at}초 삭제`} onClick={() => onChange({ moments: s.moments.filter((_, n) => n !== i) })} className="press ml-auto p-1 text-muted hover:text-ink">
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
    </details>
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
  if (!mark) return <div className="h-full overflow-hidden rounded-card bg-ink">{children}</div>;
  const shown = { subject: s.subject, point: s.point, [mark]: draft ?? s[mark] };
  const { kept, words } = guides({ ...s, ...shown });
  return (
    <div
      data-marker
      className="relative h-full cursor-crosshair touch-none overflow-hidden rounded-card bg-ink select-none"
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
