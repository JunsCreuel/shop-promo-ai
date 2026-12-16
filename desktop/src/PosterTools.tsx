import { useEffect, useRef, useState } from "react";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { partLabel } from "@/lib/poster/checks";
import { FACTS, K, OUTS, PAPERS, PART_IDS, PRINT_MM, SNS, UNIT, ZOOM, factTexts, fieldOf, isLocked, paperName, partOf, photoOf, withLock, withOut, withPart, withPhoto, withWord, withoutWord, type OutId, type PaperId, type PartId, type PhotoLook, type Poster, type Print, type SnsId } from "@/lib/poster/poster";
import { briefPost, priceLines, type Brief } from "@/lib/reels/brief";
import { TEXT_FONTS, type TextFont } from "@/lib/reels/edit";
import { captionsOf } from "@/lib/reels/lanes";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { IconButton, Plain } from "./controls";
import { Slide } from "./fields";
import type { Frames } from "./frames";
import { STEP, type Picked } from "./PosterStage";
import { bandOf } from "./PosterView";
import { CHANNELS, chosen, type ChannelId, type Project } from "./project";
import { Scrub } from "./Scrub";

export const DPI = 300;
/** key 가 같은 고침은 실행 취소 한 번으로 묶인다 */
export type SetPoster = (fn: (p: Poster) => Poster, key?: string) => void;

const FONT_OPTIONS = (Object.keys(TEXT_FONTS) as TextFont[]).map((value) => ({ value, label: TEXT_FONTS[value] }));
const sizeWord = (k: number) => (k < 0.9 ? "작게" : k <= 1.12 ? "보통" : "크게");
const airWord = (v: number) => (v < 0.85 ? "좁게" : v <= 1.15 ? "보통" : "넓게");

const Head = ({ label, onClose }: { label: string; onClose: () => void }) => (
  <div className="-mt-2 -mr-2 flex items-center">
    <h2 className="flex-1 text-base text-muted">{label}</h2>
    <IconButton label="선택 해제" onClick={onClose}>
      <Icon name="x" />
    </IconButton>
  </div>
);
const Lock = ({ on, onLock }: { on: boolean; onLock: (on: boolean) => void }) => (
  <Plain aria-pressed={on} on={on} className="border border-line" onClick={() => onLock(!on)}>
    {on ? "잠금 해제" : "잠그기"}
  </Plain>
);
/** 끌지 않고 옮기는 버튼 */
function Moves({ label, disabled, onMove }: { label: string; disabled: boolean; onMove: (x: number, y: number) => void }) {
  const one = (name: string, x: number, y: number, turn: string) => (
    <IconButton label={`${label} ${name} 옮기기`} disabled={disabled} className="border border-line" onClick={() => onMove(x, y)}>
      <Icon name="chevronRight" className={cn("h-4 w-4", turn)} />
    </IconButton>
  );
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[15px] font-semibold">위치</span>
      <div className="flex gap-1.5" role="group" aria-label={`${label} 위치`}>
        {one("왼쪽으로", -1, 0, "rotate-180")}
        {one("오른쪽으로", 1, 0, "")}
        {one("위로", 0, -1, "-rotate-90")}
        {one("아래로", 0, 1, "rotate-90")}
      </div>
    </div>
  );
}

type WholeProps = { poster: Poster; out: OutId; brief: Brief; texts: Record<PartId, string>; set: SetPoster; onPick: (p: Picked, write?: boolean) => void; /** 사진에서 고른 색 */ colors: readonly string[] };
/** 아무것도 고르지 않았을 때: 들어간 것 목록과 바탕색 */
export function Whole({ poster, out, brief, texts, set, onPick, colors }: WholeProps) {
  const { parts, photo, air } = poster.outs[out];
  const row = (id: Exclude<Picked, null>, label: string, value: string, empty: boolean) => (
    <li key={id}>
      <button type="button" onClick={() => onPick(id, empty)} className="press -mx-2 flex min-h-10 w-[calc(100%+16px)] items-center gap-3 rounded-btn px-2 text-left hover:bg-subtle">
        <span className="w-20 shrink-0 text-sm text-muted">{label}</span>
        <span className={cn("min-w-0 flex-1 truncate text-base", empty && "text-muted")}>{value}</span>
        {isLocked(poster, id) && <span className="shrink-0 text-xs font-semibold text-muted">잠금</span>}
      </button>
    </li>
  );
  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-base font-bold">포스터 구성</h2>
        <ul>
          {PART_IDS.map((id) => row(id, partLabel(id, brief), parts[id]?.off ? "빠져 있음" : texts[id] || "입력 필요", !texts[id]))}
          {row("photo", "사진", photo.source ? `확대 ${Math.round(photo.zoom * 100)}%` : "없음", !photo.source)}
        </ul>
      </div>
      <div role="radiogroup" aria-label="바탕색" className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-[15px] font-semibold">바탕색</span>
        {[...new Set([...colors, poster.band])].map((c) => (
          <button key={c} type="button" role="radio" aria-checked={c === poster.band} aria-label={`바탕색 ${c}`} onClick={() => set((p) => ({ ...p, band: c }))} className={cn("press h-7 w-7 rounded-full border border-line", c === poster.band && "ring-2 ring-brand-500 ring-offset-2")} style={{ background: c }} />
        ))}
        <label className="press relative grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-line hover:bg-subtle" title="다른 색">
          <Icon name="plus" className="h-4 w-4" />
          <input type="color" aria-label="다른 바탕색" value={poster.band} onChange={(e) => set((p) => ({ ...p, band: e.target.value }), "band")} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
      </div>
      <Slide label="글자 위아래 여백" min={0.5} max={2} step={0.05} value={air} show={airWord(air)} onChange={(v) => set((p) => withOut(p, out, { air: v }), "air")} />
    </section>
  );
}

type TextProps = {
  id: PartId;
  project: Project;
  poster: Poster;
  out: OutId;
  others: readonly ChannelId[];
  text: string;
  /** 지금 놓인 자리. 포스터에 없으면 null */
  at: { dx: number; dy: number } | null;
  writing: boolean;
  onWriting: (on: boolean) => void;
  set: SetPoster;
  /** 홍보 정보를 고치고 이 포스터도 따라가게 */
  onBrief: (part: Partial<Brief>) => void;
  onClose: () => void;
};
/** 고른 문구의 크기 · 위치 · 서체. 보고 있는 쪽에만 반영한다 */
export function TextTool({ id, project, poster, out, others, text, at, writing, onWriting, set, onBrief, onClose }: TextProps) {
  const { brief } = project;
  const part = partOf(poster.outs[out], id);
  const locked = isLocked(poster, id);
  const label = partLabel(id, brief);
  const own = poster.words[id] !== undefined && poster.words[id] !== factTexts(brief)[id];
  if (writing)
    return (
      <section>
        <Head label="선택한 문구" onClose={onClose} />
        <Words id={id} project={project} poster={poster} others={others} text={text} onWord={(w) => set((p) => withWord(p, id, w, brief))} onBrief={onBrief} onDone={() => onWriting(false)} />
      </section>
    );
  return (
    <section className="space-y-4">
      <div>
        <Head label="선택한 문구" onClose={onClose} />
        <p className={cn("text-lg break-keep whitespace-pre-line", text ? "font-bold" : "text-muted")}>{text || `${label} 없음`}</p>
        <div className="-ml-3 flex flex-wrap">
          <Plain disabled={locked} onClick={() => onWriting(true)}>
            <Icon name="edit" className="h-4 w-4" />
            {text ? `${label} 바꾸기` : `${label} 입력`}
          </Plain>
          {own && !locked && <Plain onClick={() => set((p) => withoutWord(p, id))}>홍보 정보대로</Plain>}
        </div>
      </div>
      {at && (
        <>
          <Slide label="글자 크기" min={K.min} max={K.max} step={0.02} value={part.k} show={sizeWord(part.k)} disabled={locked} onChange={(k) => set((p) => withPart(p, out, id, { k }), `${id}-size`)} />
          <Moves label={label} disabled={locked} onMove={(x, y) => set((p) => withPart(p, out, id, { dx: at.dx + x * STEP * 2, dy: at.dy + y * STEP * 2 }), `${id}-move`)} />
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="poster-font" className="text-[15px] font-semibold">
              서체
            </label>
            <div className="w-40">
              <Select id="poster-font" disabled={locked} value={poster.fonts[id] ?? "gothic"} options={FONT_OPTIONS} onChange={(e) => set((p) => ({ ...p, fonts: { ...p.fonts, [id]: e.target.value as TextFont } }))} />
            </div>
          </div>
        </>
      )}
      {text && (
        <div className="flex gap-2">
          <Lock on={locked} onLock={(on) => set((p) => withLock(p, id, on, brief))} />
          <Plain disabled={locked} className="border border-line" onClick={() => set((p) => withPart(p, out, id, { off: part.off ? undefined : true }))}>
            {part.off ? `${OUTS[out]}에 넣기` : `${OUTS[out]}에서 빼기`}
          </Plain>
        </div>
      )}
    </section>
  );
}

const SCOPES = { all: "이번 홍보 전체", one: "이 포스터만" } as const;
type Scope = keyof typeof SCOPES;
type Effect = readonly [what: string, how: "바뀜" | "그대로" | "직접 수정 필요"];
/** 적용하면 어디가 바뀌는지 */
function effectsOf(scope: Scope, id: PartId, project: Project, poster: Poster, others: readonly ChannelId[]): Effect[] {
  const { brief, edit, post, versions } = project;
  const out: Effect[] = [[Object.values(OUTS).join(" · "), "바뀜"]];
  if (scope === "one") {
    const rest = [edit ? CHANNELS.reels : "", ...others.map((c) => CHANNELS[c])].filter(Boolean);
    return rest.length ? [...out, [rest.join(" · "), "그대로"]] : out;
  }
  const captions = edit && !edit.locks?.includes("text") ? captionsOf(edit).filter((c) => c.text.fact && FACTS[id].includes(c.text.fact)).length : 0;
  if (captions) out.push([`릴스 자막 ${captions}곳`, "바뀜"]);
  if (edit && post && post === briefPost(brief)) out.push(["인스타 글", "바뀜"]);
  out.push(...others.map((c): Effect => [CHANNELS[c], "직접 수정 필요"]));
  const kept = versions.length + poster.saves.length;
  if (kept) out.push([`저장한 시안 ${kept}개`, "그대로"]);
  return out;
}

type WordsProps = { id: PartId; project: Project; poster: Poster; others: readonly ChannelId[]; text: string; onWord: (w: string) => void; onBrief: (part: Partial<Brief>) => void; onDone: () => void };
/** 문구 바꾸기 */
function Words({ id, project, poster, others, text, onWord, onBrief, onDone }: WordsProps) {
  const { brief } = project;
  const field = fieldOf(id, brief);
  const prices = priceLines(brief);
  const line = Math.min(brief.priceLine ?? 0, Math.max(0, prices.length - 1));
  const [scope, setScope] = useState<Scope>(poster.words[id] === undefined ? "all" : "one");
  const [fact, setFact] = useState(id === "price" ? (prices[line] ?? "") : brief[field]);
  const [word, setWord] = useState(text);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => form.current?.querySelector<HTMLElement>("#poster-word")?.focus(), [scope]);
  const apply = () => {
    if (scope === "one") onWord(word.trim());
    else onBrief({ [field]: id === "price" && prices.length > 1 ? prices.map((p, i) => (i === line ? fact.trim() : p)).join("\n") : fact.trim() });
    onDone();
  };
  return (
    <form
      ref={form}
      className="space-y-4 pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
        e.stopPropagation();
        onDone();
      }}
    >
      <div role="radiogroup" aria-label="바꿀 범위" className="grid grid-cols-2 gap-1 rounded-btn bg-line-soft p-1">
        {(Object.keys(SCOPES) as Scope[]).map((s) => (
          <button key={s} type="button" role="radio" aria-checked={s === scope} onClick={() => setScope(s)} className={cn("press h-9 rounded-btn text-sm font-semibold", s === scope ? "bg-surface" : "text-body")}>
            {SCOPES[s]}
          </button>
        ))}
      </div>
      <FormField label={scope === "all" ? partLabel(id, brief) : "포스터 문구"} htmlFor="poster-word">
        {scope === "all" ? <Input id="poster-word" value={fact} maxLength={60} onChange={(e) => setFact(e.target.value)} /> : <Textarea id="poster-word" rows={2} value={word} maxLength={80} onChange={(e) => setWord(e.target.value)} />}
      </FormField>
      <dl className="space-y-1 text-sm" aria-label="적용 범위">
        {effectsOf(scope, id, project, poster, others).map(([what, how]) => (
          <div key={what} className="flex justify-between gap-3">
            <dt className="min-w-0 truncate text-body">{what}</dt>
            <dd className={cn("shrink-0", how === "그대로" ? "text-muted" : "font-semibold", how === "직접 수정 필요" && "text-danger")}>{how}</dd>
          </div>
        ))}
      </dl>
      <div className="flex justify-end gap-1">
        <Plain onClick={onDone}>취소</Plain>
        <Plain type="submit" on>
          문구 적용
        </Plain>
      </div>
    </form>
  );
}

type PhotoProps = { project: Project; poster: Poster; out: OutId; frames: Frames; set: SetPoster; onGet: () => Promise<readonly Source[]>; /** 폭 1000 기준으로 옮긴다 */ onMove: (dx: number, dy: number) => void; onClose: () => void };
export function PhotoTool({ project, poster, out, frames, set, onGet, onMove, onClose }: PhotoProps) {
  const { photo } = poster.outs[out];
  const locked = isLocked(poster, "photo");
  const now = project.sources.find((s) => s.id === photo.source);
  const put = (part: Partial<PhotoLook>, key?: string) => set((p) => withOut(p, out, { photo: { ...p.outs[out].photo, ...part } }), key);
  async function use(s: Source) {
    const band = photo.source ? poster.band : await bandOf(project.id, s);
    set((p) => withPhoto(p, out, s, band));
  }
  const bring = () => void onGet().then(([s]) => s && use(s));
  return (
    <section className="space-y-4">
      <Head label={photo.source ? "선택한 사진" : "사진"} onClose={onClose} />
      <ul className="grid grid-cols-5 gap-2 empty:hidden">
        {chosen(project).map((s, i) => (
          <li key={s.id}>
            <button type="button" disabled={locked} aria-label={`${i + 1}번째 자료 ${s.shows || s.name}`} aria-pressed={s.id === photo.source} onClick={() => s.id !== photo.source && void use(s)} className={cn("press block aspect-square w-full overflow-hidden rounded-print bg-line-soft disabled:opacity-50", s.id === photo.source && "ring-2 ring-brand-500")}>
              <img src={s.thumb} alt="" className="h-full w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      <Plain disabled={locked} className="w-full border border-line" onClick={bring}>
        <Icon name="image" className="h-4 w-4" />
        사진·영상 가져오기
      </Plain>
      {now?.kind === "video" && !locked && (
        <FormField label="영상에서 쓸 화면" aside={`${photo.at.toFixed(1)}초`}>
          <Scrub label="영상에서 쓸 화면" source={now} frames={frames} at={photo.at} onAt={(at) => put({ at }, "photo-at")} />
        </FormField>
      )}
      {photo.source && (
        <>
      <Slide label="사진 확대" min={ZOOM.min} max={ZOOM.max} step={0.01} value={photo.zoom} show={`${Math.round(photo.zoom * 100)}%`} disabled={locked} onChange={(zoom) => put({ zoom }, "photo-zoom")} />
      <Moves label="사진" disabled={locked} onMove={(x, y) => onMove(x * STEP * 4 * UNIT, y * STEP * 4 * UNIT)} />
      <div className="flex gap-2">
        <Lock on={locked} onLock={(on) => set((p) => withLock(p, "photo", on, project.brief))} />
        {now && (
          <Plain disabled={locked} className="border border-line" onClick={() => put({ ...photoOf(now), at: photo.at })}>
            처음 구도로
          </Plain>
        )}
      </div>
        </>
      )}
    </section>
  );
}

const PAPER_OPTIONS: { value: PaperId; label: string }[] = [...(Object.keys(PAPERS) as (keyof typeof PAPERS)[]).map((value) => ({ value, label: `${PAPERS[value].label} · ${PAPERS[value].w} × ${PAPERS[value].h}mm` })), { value: "custom", label: "직접 입력" }];
const BLEED_OPTIONS = [0, 2, 3, 5].map((b) => ({ value: String(b), label: b ? `사방 ${b}mm` : "없음" }));
const SNS_OPTIONS = (Object.keys(SNS) as SnsId[]).map((value) => ({ value, label: `${SNS[value].label} · ${SNS[value].w} × ${SNS[value].h}` }));
const FIRST_PRINT: Print = { paper: "a3", w: PAPERS.a3.w, h: PAPERS.a3.h, bleed: 3 };

/** 크기와 출력 설정. 필요할 때만 연다 */
export function SizeTool({ poster, out, open, onOpen, set }: { poster: Poster; out: OutId; open: boolean; onOpen: (on: boolean) => void; set: SetPoster }) {
  const { print, sns } = poster;
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) box.current?.querySelector<HTMLElement>("select")?.focus();
  }, [open]);
  // 용지를 고르면 늘어난 칸까지 보이게
  const paperNow = print?.paper;
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: "nearest" });
  }, [open, paperNow]);
  const door = out === "door";
  const put = (part: Partial<Print>) => set((p) => ({ ...p, print: { ...(p.print ?? FIRST_PRINT), ...part } }));
  const paper = (id: PaperId) => put(id === "custom" ? { paper: id } : { paper: id, w: PAPERS[id].w, h: PAPERS[id].h });
  return (
    <section ref={box} className="py-3!">
      <button type="button" aria-expanded={open} onClick={() => onOpen(!open)} className="press flex min-h-11 w-full items-center gap-2 text-left text-base">
        <b>{door ? "인쇄 규격" : "이미지 크기"}</b>
        <span className={cn("ml-auto text-sm", door && !print ? "font-semibold text-danger" : "text-muted")}>{door ? (print ? paperName(print) : "선택 필요") : SNS[sns].label}</span>
        <Icon name="chevronRight" className={cn("h-4 w-4 text-muted", open && "rotate-90")} />
      </button>
      {open && (
        <div className="space-y-3 py-2">
          {door ? (
            <FormField label="용지" htmlFor="print-paper">
              <Select id="print-paper" value={print?.paper ?? ""} options={print ? PAPER_OPTIONS : [{ value: "", label: "용지 선택" }, ...PAPER_OPTIONS]} onChange={(e) => e.target.value && paper(e.target.value as PaperId)} />
            </FormField>
          ) : (
            <Select aria-label="이미지 크기" value={sns} options={SNS_OPTIONS} onChange={(e) => set((p) => ({ ...p, sns: e.target.value as SnsId }))} />
          )}
          {door && print?.paper === "custom" && (
            <div className="grid grid-cols-2 gap-3">
              <Mm id="print-w" label="가로(mm)" value={print.w} onValue={(w) => put({ w })} />
              <Mm id="print-h" label="세로(mm)" value={print.h} onValue={(h) => put({ h })} />
            </div>
          )}
          {door && print && (
            <>
              <FormField label="재단 여백" htmlFor="print-bleed">
                <Select id="print-bleed" value={String(print.bleed)} options={BLEED_OPTIONS} onChange={(e) => put({ bleed: Number(e.target.value) })} />
              </FormField>
              <p className="text-sm text-muted">RGB · 최대 {DPI}dpi</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
/** 다 적은 뒤에 크기를 바꾼다 (적는 중의 값으로 배치가 튀지 않게) */
function Mm({ id, label, value, onValue }: { id: string; label: string; value: number; onValue: (v: number) => void }) {
  const done = (el: HTMLInputElement) => {
    const v = Math.round(Math.min(PRINT_MM.max, Math.max(PRINT_MM.min, Number(el.value) || value)));
    el.value = String(v);
    if (v !== value) onValue(v);
  };
  return (
    <FormField label={label} htmlFor={id}>
      <Input key={value} id={id} type="number" min={PRINT_MM.min} max={PRINT_MM.max} defaultValue={value} onBlur={(e) => done(e.currentTarget)} onKeyDown={(e) => e.key === "Enter" && done(e.currentTarget)} />
    </FormField>
  );
}
