import { useEffect, useMemo, useState, type ReactNode } from "react";
import { swatches } from "@/components/poster/drawPoster";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { checksOf, partLabel, type Check } from "@/lib/poster/checks";
import { bledArea, dragPhoto } from "@/lib/poster/layout";
import { pdfOf } from "@/lib/poster/pdf";
import { OUTS, OUT_IDS, PART_IDS, WORD_BANDS, SNS, fieldOf, paperName, resetParts, textsOf, withOld, withOut, withPart, withSave, withoutWord, type OutId, type PartId, type Poster, type PosterSave } from "@/lib/poster/poster";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import { Go, IconButton, More, Plain } from "./controls";
import { Fact } from "./Facts";
import { day } from "./fields";
import type { Frames } from "./frames";
import { Mark } from "./icons";
import { PosterStage, type Picked } from "./PosterStage";
import { DPI, PhotoTool, SizeTool, TextTool, Whole, type SetPoster } from "./PosterTools";
import { bleedOf, renderPoster, useLaid, useStill } from "./PosterView";
import { changeBrief, type ChannelId } from "./project";
import { keepSpot, spotOf } from "./spot";
import type { Work } from "./useProject";

/** 파일로 쓸 그림의 가장 긴 변 (px). 큰 용지에서 메모리를 넘기지 않게 */
const LONG_PX = 10_000;
/** 글로 시작할 때 묻는 칸 (모두 비워도 된다) */
const FIRST = ["shop", "product", "price", "goal", "until"] as const;

type Props = {
  work: Work;
  poster: Poster;
  frames: Frames;
  /** 사이트에서 만든 다른 결과물의 종류 */
  others: readonly ChannelId[];
  off: boolean;
  /** 사진 가져오기. 넣은 자료를 준다 */
  onGet: () => Promise<readonly Source[]>;
  bar: (right: ReactNode) => ReactNode;
};
type Job = { busy: true } | { file: string; what: string } | { error: string };

/** 포스터 하나를 매장용과 SNS용으로 다듬는 화면. 왼쪽은 전체 모습, 오른쪽은 고른 것만 */
export function PosterEditor({ work, poster, frames, others, off, onGet, bar }: Props) {
  const { project, change, stamp, undo, redo, canUndo, canRedo } = work;
  const { brief } = project;
  const [out, setOut] = useState<OutId>(() => spotOf(project.id).out ?? "door");
  const [picked, setPicked] = useState<Picked>(null);
  const [writing, setWriting] = useState(false);
  const [sizing, setSizing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const { photo } = poster.outs[out];
  const { laid, texts, ready } = useLaid(poster, out, brief);
  const { still, lost } = useStill(project.id, photo);
  const names = useMemo(() => Object.fromEntries(PART_IDS.map((id) => [id, partLabel(id, { goal: brief.goal })])) as Record<PartId, string>, [brief.goal]);
  const { laid: stand } = useLaid(poster, out, brief, names);
  const blank = !laid.parts.length;
  /** 글로 시작한 포스터는 다 적을 때까지 입력칸을 한 번에 연다 */
  const [filling, setFilling] = useState(() => Object.values(textsOf(poster, brief)).every((t) => !t.trim()));
  const area = laid.photo;
  const set: SetPoster = (fn, key = "") => change((p) => (p.poster ? { ...p, poster: fn(p.poster) } : p), key && `poster-${out}-${key}`);

  const pick = (p: Picked, write = false) => {
    setPicked(p);
    setWriting(write && p !== null && p !== "photo");
  };
  const turn = (next: OutId) => {
    setOut(next);
    setSizing(false);
    setWriting(false);
    keepSpot(project.id, { out: next });
  };
  useEffect(() => {
    if (off) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || (e.target as HTMLElement).closest("dialog, [data-pop], input:not([type=range]), textarea, select")) return;
      setPicked(null);
      setWriting(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [off]);

  const checks = checksOf({ poster, out, laid, brief, texts, media: still });
  const fixes = checks.filter((c) => c.state === "fix");
  const openSize = () => {
    setPicked(null);
    setSizing(true);
  };
  const go = (c: Check) => {
    if (c.go === "print") openSize();
    else if (c.go) pick(c.go, c.key === "contact" || c.key.startsWith("empty"));
  };

  // ── 저장. 파일을 쓴 뒤에만 저장됐다고 적는다
  const door = out === "door";
  const save = () => {
    if (door && !poster.print) openSize();
    else if (fixes.length) setAsking(true);
    else void write();
  };
  async function write() {
    setAsking(false);
    if (photo.source && !still) return;
    setJob({ busy: true });
    // 큰 그림을 그리느라 멈추기 전에 버튼이 바뀐 모습부터
    await new Promise((ok) => setTimeout(ok, 30));
    try {
      const print = door ? poster.print : null;
      const name = [texts.shop, (texts.title || project.name).replace(/\s+/g, " "), "포스터", print ? paperName(print) : SNS[poster.sns].label.replace(":", "대")].filter(Boolean).join(" ");
      const [fw, fh] = print ? [print.w + print.bleed * 2, print.h + print.bleed * 2] : [0, 0];
      const dots = print ? Math.min(DPI / 25.4, LONG_PX / Math.max(fw, fh)) : 0;
      const size = print ? { w: Math.round(fw * dots), h: Math.round(fh * dots) } : SNS[poster.sns];
      const { data, thumb } = await renderPoster(poster, out, laid, still, size);
      const file = await (print ? window.studio.exportPoster(name, pdfOf({ jpeg: data, pw: size.w, ph: size.h, w: print.w, h: print.h, bleed: print.bleed }), "pdf") : window.studio.exportPoster(name, data, "jpg"));
      if (!file) return setJob(null);
      const at = new Date().toISOString();
      stamp((p) => (p.poster ? { ...p, poster: { ...p.poster, saves: withSave(poster, out, thumb, texts, at).saves } } : p));
      setJob({ file, what: print ? "인쇄용 PDF 저장됨" : "SNS 이미지 저장됨" });
    } catch (e) {
      console.warn("[poster]", e);
      setJob({ error: "포스터 파일을 저장하지 못했어요. 저장할 폴더를 다시 골라 주세요." });
    }
  }

  const saves = poster.saves.filter((s) => s.out === out);
  const done = job && "file" in job ? job : null;
  const failed = job && "error" in job ? job : null;
  return (
    <div className="flex h-full flex-col">
      {bar(
        <>
          <IconButton label="실행 취소" disabled={!canUndo} onClick={undo}>
            <Mark name="undo" />
          </IconButton>
          <IconButton label="다시 실행" disabled={!canRedo} onClick={redo}>
            <Mark name="redo" />
          </IconButton>
          <Go className="px-4!" busy={job !== null && "busy" in job} disabled={!ready || blank || (photo.source !== "" && !still)} onClick={save}>
            <Icon name="download" className="h-4 w-4" />
            {door ? "인쇄용 PDF 저장" : "SNS 이미지 저장"}
          </Go>
          <More items={[{ label: `${OUTS[out]} 글자 처음 배치로`, onClick: () => set((p) => resetParts(p, out)) }]} />
        </>,
      )}
      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1 bg-line-soft">
          <PosterStage poster={poster} out={out} laid={laid} still={still} stand={blank ? stand : null} brief={brief} picked={picked} onPick={(p) => p !== picked && pick(p)} onPart={(id, part, key) => set((p) => withPart(p, out, id, part), key)} onPhoto={(next, key) => set((p) => withOut(p, out, { photo: next }), key)} />
          {lost && (
            <p role="alert" className="absolute inset-x-0 top-4 mx-auto w-max rounded-btn bg-surface px-4 py-2 text-sm text-danger">
              사진 파일을 열지 못했어요. 다른 사진을 골라 주세요.
            </p>
          )}
        </div>
        <aside aria-label="포스터 수정" className="w-[340px] shrink-0 divide-y divide-line-soft overflow-y-auto border-l border-line-soft bg-surface px-6 [&>section]:py-5">
          <section className="space-y-3">
            <h2 className="text-base font-bold">사용할 곳</h2>
            <div role="radiogroup" aria-label="사용할 곳" className="grid grid-cols-2 gap-2">
              {OUT_IDS.map((o) => (
                <button key={o} type="button" role="radio" aria-checked={o === out} onClick={() => turn(o)} className={cn("press h-11 rounded-btn border text-base font-bold", o === out ? "border-ink bg-ink text-white" : "border-line hover:bg-subtle")}>
                  {OUTS[o]}
                </button>
              ))}
            </div>
          </section>
          {filling && picked === null ? (
            <section className="space-y-4">
              <h2 className="text-base font-bold">포스터에 넣을 내용</h2>
              {[...FIRST, fieldOf("contact", brief)].map((name) => (
                <Fact key={name} name={name} brief={brief} onBrief={(part, key) => change((p) => changeBrief(p, part), key)} />
              ))}
              <Plain on className="w-full" onClick={() => setFilling(false)}>
                입력 완료
              </Plain>
            </section>
          ) : picked === null ? (
            <Whole poster={poster} out={out} brief={brief} texts={texts} set={set} onPick={pick} colors={still ? swatches(still) : photo.source ? [] : WORD_BANDS} />
          ) : picked === "photo" ? (
            <PhotoTool project={project} poster={poster} out={out} frames={frames} set={set} onGet={onGet} onMove={(dx, dy) => still && area && set((p) => withOut(p, out, { photo: dragPhoto(p.outs[out].photo, bledArea(laid, area, bleedOf(p, out)), still.w, still.h, dx, dy) }), "photo-move")} onClose={() => pick(null)} />
          ) : (
            <TextTool key={picked} id={picked} project={project} poster={poster} out={out} others={others} text={texts[picked]} at={laid.parts.find((b) => b.id === picked) ?? null} writing={writing} onWriting={setWriting} set={set} onBrief={(part) => change((p) => (p.poster ? { ...changeBrief(p, part), poster: withoutWord(p.poster, picked) } : p))} onClose={() => pick(null)} />
          )}
          <Checks checks={checks} onGo={go} />
          <SizeTool poster={poster} out={out} open={sizing} onOpen={setSizing} set={set} />
          {saves.length > 0 && <Saves saves={saves} texts={texts} onBack={(s) => set((p) => withOld(p, s))} />}
        </aside>
      </div>
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title="저장 전 확인할 항목"
        footer={
          <>
            <Plain className="h-11! border border-line" onClick={() => void write()}>
              이대로 저장
            </Plain>
            <Go
              onClick={() => {
                setAsking(false);
                if (fixes[0]) go(fixes[0]);
              }}
            >
              고치러 가기
            </Go>
          </>
        }
      >
        <ul className="space-y-2 text-base">
          {fixes.map((c) => (
            <li key={c.key}>{c.text}</li>
          ))}
        </ul>
      </Modal>
      <Modal
        open={done !== null || failed !== null}
        onClose={() => setJob(null)}
        title={done ? done.what : "포스터 저장 실패"}
        footer={
          <>
            <Plain className="h-11!" onClick={() => setJob(null)}>
              닫기
            </Plain>
            {done ? <Go onClick={() => void window.studio.showFile(done.file)}>폴더 열기</Go> : <Go onClick={() => void write()}>다시 저장</Go>}
          </>
        }
      >
        {done && (
          <p className="text-sm break-all text-body">
            <b className="mr-2 text-ink">저장 위치</b>
            {done.file}
          </p>
        )}
        {failed && <p className="text-base text-danger">{failed.error}</p>}
      </Modal>
    </div>
  );
}

const STATE = { ok: "확인됨", fix: "수정 필요", note: "참고" } as const;
/** 실제로 잰 것만. 고칠 것은 누르면 그 자리로 */
function Checks({ checks, onGo }: { checks: readonly Check[]; onGo: (c: Check) => void }) {
  const line = (c: Check) => (
    <>
      <span aria-hidden className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-print text-sm font-bold text-white", c.state === "ok" ? "bg-ink" : c.state === "fix" ? "bg-danger" : "border border-faint")}>
        {c.state === "ok" ? <Icon name="check" className="h-3.5 w-3.5" /> : c.state === "fix" ? "!" : ""}
      </span>
      <span className={cn("min-w-0", c.state === "fix" && "font-semibold")}>{c.text}</span>
      <span className="sr-only">{STATE[c.state]}</span>
    </>
  );
  return (
    <section className="space-y-2">
      <h2 className="text-base font-bold">출력 전 확인</h2>
      <ul>
        {checks.map((c) => (
          <li key={c.key} data-check={c.state}>
            {c.go ? (
              <button type="button" onClick={() => onGo(c)} className="press -mx-2 flex min-h-9 w-[calc(100%+16px)] items-center gap-2.5 rounded-btn px-2 text-left text-sm hover:bg-subtle">
                {line(c)}
                <Icon name="chevronRight" className="ml-auto h-4 w-4 text-muted" />
              </button>
            ) : (
              <p className="flex min-h-9 items-center gap-2.5 text-sm">{line(c)}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 파일로 저장한 시안들. 문구가 지금과 다르면 그때 문구를 보인다 */
function Saves({ saves, texts, onBack }: { saves: readonly PosterSave[]; texts: Record<PartId, string>; onBack: (s: PosterSave) => void }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-bold">저장한 시안</h2>
      <ul className="space-y-2">
        {saves.toReversed().map((s) => {
          const old = PART_IDS.find((id) => s.texts[id] !== texts[id]);
          return (
            <li key={s.n} className="flex items-center gap-3">
              <img src={s.thumb} alt={`${s.n}차 시안`} className="h-16 w-auto shrink-0 rounded-print border border-line-soft" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{s.n}차</p>
                <p className="truncate text-muted tabular-nums">{day(s.at)}</p>
                {old && <p className="truncate">이전 문구 {s.texts[old] || "없음"}</p>}
              </div>
              <Plain className="px-2!" onClick={() => onBack(s)}>
                이 구도로
              </Plain>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
