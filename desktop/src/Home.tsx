import { useEffect, useMemo, useState } from "react";
import { H, W } from "@/components/reels/drawReel";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Logo } from "@/components/ui/Logo";
import { Modal } from "@/components/ui/Modal";
import { cutAt, type EditPlan } from "@/lib/reels/edit";
import { OUTS } from "@/lib/poster/poster";
import { cn } from "@/lib/utils/cn";
import { Go, More, Plain } from "./controls";
import { clock, day } from "./fields";
import { isVideo, mediaUrl, readProject, type Project } from "./project";
import { PosterPic } from "./PosterView";
import { spotOf } from "./spot";
import type { Frame, ProjectRow } from "./studio";
import { useOpened } from "./useProject";
import { usePlayer } from "./usePlayer";
import type { Door } from "./Workspace";

/** 원본의 한 화면을 그대로 */
export function Still({ project, frame, cover, className }: { project: string; frame: Frame | null; cover?: string; className?: string }) {
  if (!frame) return <span className={className}>{cover && <img src={cover} alt="" className="h-full w-full object-cover" />}</span>;
  const url = mediaUrl(project, frame.file);
  return <span className={className}>{isVideo(frame.file) ? <video src={`${url}#t=${frame.at}`} poster={cover || undefined} muted preload="metadata" tabIndex={-1} className="h-full w-full object-cover" /> : <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>;
}
/** 빈 작업은 글만 적힌 종이로 보인다 */
const PIC = "block overflow-hidden bg-line";

type HomeProps = { rows: readonly ProjectRow[]; connected: boolean | null; error: string; onOpen: (id: string, door?: Door) => void; onNew: (shop?: string) => void; onCopy: (id: string) => void; onTrash: (id: string) => void; onBring: () => void; onPage: (p: "refs" | "designs") => void };
const MANY = 8;

/** 처음 화면: 마지막으로 만지던 실제 화면과 받은 수정 요청에서 바로 이어 간다 */
export function Home({ rows, connected, error, onOpen, onNew, onCopy, onTrash, onBring, onPage }: HomeProps) {
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const [gone, setGone] = useState<ProjectRow | null>(null);
  const word = find.trim();
  const [last, ...rest] = rows;
  const asks = rows.flatMap((r) => r.open.map((a) => ({ row: r, ask: a })));
  const found = word ? rows.filter((r) => `${r.name} ${r.shop}`.includes(word)) : [];
  const tile = (r: ProjectRow) => (
    <li key={r.id} className="group relative w-36">
      <button type="button" onClick={() => onOpen(r.id)} className="press block w-full text-left">
        <Still project={r.id} frame={r.frame} cover={r.cover} className={`${PIC} h-48 w-36 rounded-btn`} />
        <span className="mt-2 block truncate pr-8 text-sm text-muted">{r.shop.trim() || "가게 선택 전"}</span>
        <span className="block truncate text-base font-semibold">{r.name || "이름 없음"}</span>
        {r.asks > 0 && <span className="block text-sm font-semibold text-brand-700">수정 요청 {r.asks}건</span>}
      </button>
      <div className="absolute top-49 -right-2">
        <More
          label={`${r.name} 더보기`}
          items={[
            { label: "작업 복사", onClick: () => onCopy(r.id) },
            ...(r.shop.trim() ? [{ label: "이 가게의 새 홍보", onClick: () => onNew(r.shop.trim()) }] : []),
            { label: "휴지통으로 보내기", onClick: () => setGone(r) },
          ]}
        />
      </div>
    </li>
  );
  const shops = useMemo(() => {
    const out = new Map<string, ProjectRow[]>();
    for (const r of rows) out.set(r.shop.trim(), [...(out.get(r.shop.trim()) ?? []), r]);
    return [...out];
  }, [rows]);

  return (
    <div className="flex h-full flex-col">
      <header className="relative z-40 flex h-16 shrink-0 items-center gap-1 bg-surface px-4">
        <Logo className="mr-4 text-base" />
        <div className="w-64">
          <Input aria-label="가게 · 작업 찾기" placeholder="가게 · 작업 찾기" value={find} onChange={(e) => setFind(e.target.value)} className="h-10!" />
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Plain onClick={() => onPage("designs")}>내 디자인</Plain>
          <Plain onClick={() => onPage("refs")}>참고 영상</Plain>
          <Plain className="mx-1 border border-ink" onClick={() => onNew()}>
            <Icon name="plus" className="h-4 w-4" />새 홍보
          </Plain>
          <More
            items={[
              { label: "저장한 사본 열기", onClick: onBring },
              { label: connected ? "로그아웃" : "로그인", onClick: () => void (connected ? window.studio.logout() : window.studio.login()), disabled: connected === null },
            ]}
          />
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        {error && (
          <p role="alert" className="px-6 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        {word ? (
          <ul aria-label="찾은 작업" className="flex flex-wrap gap-6 p-6">
            {found.length ? found.map(tile) : <li className="text-base text-muted">찾은 작업 없음</li>}
          </ul>
        ) : (
          last && (
            <>
              <div className={cn("flex min-h-96 justify-center gap-10 bg-line-soft px-8 py-6", rest.length ? "h-[min(62vh,620px)]" : "h-full")}>
                <Last key={last.id} row={last} onOpen={() => onOpen(last.id)} />
                {asks.length > 0 && (
                  <section aria-label="수정 요청" className="flex w-[400px] min-w-0 shrink flex-col justify-center">
                    <h2 className="mb-2 px-2 text-sm font-bold">수정 요청 {rows.reduce((n, r) => n + r.asks, 0)}건</h2>
                    <ul className="-mx-1 max-h-full space-y-1 overflow-y-auto px-1">
                      {asks.map(({ row, ask }) => (
                        <li key={ask.id}>
                          <button type="button" onClick={() => onOpen(row.id, { ask: ask.id })} className="press flex w-full items-center gap-4 rounded-btn p-2 text-left hover:bg-surface">
                            <Still project={row.id} frame={ask.frame} cover={row.cover} className={`${PIC} h-24 w-14 shrink-0 rounded-print`} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm text-muted">
                                {row.shop.trim() || row.name} · <span className="tabular-nums">{ask.at === null ? "영상 전체" : clock(ask.at)}</span>
                              </span>
                              <span className="line-clamp-2 block text-base font-semibold break-keep">{ask.text}</span>
                            </span>
                            <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-muted" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
              {rest.length > 0 && !all && (
                <div className="px-6 pt-6 pb-8">
                  <ul aria-label="최근 작업" className="flex flex-wrap gap-x-6 gap-y-8">
                    {rest.slice(0, MANY).map(tile)}
                  </ul>
                  {rest.length > MANY && (
                    <Plain className="mt-6 -ml-3" onClick={() => setAll(true)}>
                      가게별 모든 작업 {rows.length}개
                    </Plain>
                  )}
                </div>
              )}
              {all &&
                shops.map(([shop, list]) => (
                  <section key={shop} className="px-6 pt-6 pb-4">
                    <div className="mb-3 flex items-center">
                      <h2 className="text-lg font-bold">{shop || "가게 선택 전"}</h2>
                      {shop && <Plain onClick={() => onNew(shop)}>이 가게의 새 홍보</Plain>}
                    </div>
                    <ul className="flex flex-wrap gap-x-6 gap-y-8">{list.map(tile)}</ul>
                  </section>
                ))}
            </>
          )
        )}
      </main>
      <Modal
        open={gone !== null}
        onClose={() => setGone(null)}
        title="이 작업을 지울까요?"
        footer={
          <>
            <Plain className="h-11!" onClick={() => setGone(null)}>
              취소
            </Plain>
            <Go
              onClick={() => {
                if (gone) onTrash(gone.id);
                setGone(null);
              }}
            >
              휴지통으로 보내기
            </Go>
          </>
        }
      >
        <p className="text-base">{[gone?.shop.trim(), gone?.name].filter(Boolean).join(" · ")}</p>
      </Modal>
    </div>
  );
}

/** 마지막 작업을 멈춘 자리 그대로 크게 */
function Last({ row, onOpen }: { row: ProjectRow; onOpen: () => void }) {
  const [project, setProject] = useState<Project | null>(null);
  useEffect(() => void window.studio.open(row.id).then((p) => setProject(readProject(p)), () => undefined), [row.id]);
  const [spot] = useState(() => spotOf(row.id));
  const edit = project?.edit;
  const poster = spot.stage === "poster" ? project?.poster : null;
  const out = spot.out ?? "door";
  const reel = !poster && Boolean(edit?.cuts.length) && spot.stage !== "originals";
  const t = spot.t ?? 0.25;
  const source = project?.sources.find((s) => s.id === spot.source) ?? project?.sources[0];
  const where = !project ? "" : poster ? `포스터 · ${OUTS[out]}` : reel && edit ? `릴스 · 장면 ${cutAt(edit, t).index + 1} · ${clock(t)}` : source ? `원본 · ${source.shows || source.name}` : "글";
  return (
    <div className="flex min-w-0 items-center gap-8">
      <button type="button" aria-label={`${row.name} 이어서 편집`} onClick={onOpen} className="press block h-full shrink-0">
        {project && poster ? <PosterPic project={project} poster={poster} out={out} className="block h-full w-auto rounded-print" /> : project && reel && edit ? <Screen project={project} edit={edit} t={t} /> : source ? <Still project={row.id} frame={{ file: source.id, at: 0 }} cover={source.thumb} className="block aspect-[4/5] h-full overflow-hidden rounded-print bg-ink" /> : <span className="block aspect-[4/5] h-full overflow-hidden rounded-print bg-surface p-6 text-left text-base leading-loose whitespace-pre-wrap shadow-object">{project?.brief.notice}</span>}
      </button>
      <div className="w-64 min-w-0 shrink">
        <p className="truncate text-base text-body">{row.shop.trim() || "가게 선택 전"}</p>
        <h1 className="mt-1 line-clamp-3 text-2xl leading-snug font-bold break-keep">{row.name || "이름 없음"}</h1>
        <p className="mt-2 truncate text-sm text-body tabular-nums">{where}</p>
        <p className="text-sm text-muted">{day(row.updatedAt)}</p>
        <Go className="mt-6" onClick={onOpen}>
          이어서 편집
        </Go>
      </div>
    </div>
  );
}

/** 편집한 릴스의 그 순간 (그 장면의 원본 하나만 연다) */
function Screen({ project, edit, t }: { project: Project; edit: EditPlan; t: number }) {
  const [only] = useState(() => ({ id: project.id, sources: project.sources.filter((s) => s.id === edit.cuts[cutAt(edit, t).index]?.source) }));
  const { opened } = useOpened(only);
  const { canvas } = usePlayer({ project, edit, media: opened, start: t });
  return <canvas ref={canvas} width={W / 2} height={H / 2} className="block h-full rounded-print bg-ink" />;
}
