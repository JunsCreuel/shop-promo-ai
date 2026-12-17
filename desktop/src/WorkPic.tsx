import { useEffect, useState } from "react";
import { H, W } from "@/components/reels/drawReel";
import type { EditPlan } from "@/lib/reels/edit";
import { shownAt } from "@/lib/reels/lanes";
import { cn } from "@/lib/utils/cn";
import { PosterPic } from "./PosterView";
import { CHANNELS, isVideo, mediaUrl, readProject, type Project } from "./project";
import { spotOf } from "./spot";
import type { Frame, ProjectRow, SiteDesign } from "./studio";
import { useOpened } from "./useProject";
import { usePlayer } from "./usePlayer";

/** 원본의 한 화면을 그대로 */
export function Still({ project, frame, cover, className }: { project: string; frame: Frame | null; cover?: string; className?: string }) {
  if (!frame) return <span className={className}>{cover && <img src={cover} alt="" className="h-full w-full object-cover" />}</span>;
  const url = mediaUrl(project, frame.file);
  return <span className={className}>{isVideo(frame.file) ? <video src={`${url}#t=${frame.at}`} poster={cover || undefined} muted preload="metadata" tabIndex={-1} className="h-full w-full object-cover" /> : <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>;
}

type Kind = "poster" | "reels" | "site" | "media" | "words";
/** 작업을 대표하는 것: 마지막으로 보던 결과물, 없으면 만든 것, 그다음 자료 */
export function kindOf(row: ProjectRow, design?: SiteDesign): Kind {
  const { stage } = spotOf(row.id);
  if (row.poster && (stage === "poster" || !row.reel)) return "poster";
  if (row.reel) return "reels";
  if (design?.thumb || row.draft) return "site";
  return row.media.length ? "media" : "words";
}
/** 작업 상태 한 줄 */
export function stateOf(row: ProjectRow, design?: SiteDesign): string {
  if (row.asks) return `수정 요청 ${row.asks}건`;
  if (row.version?.ok) return `릴스 ${row.version.n}차 확정`;
  const made = [row.reel && CHANNELS.reels, row.poster && CHANNELS.poster, (design || row.draft) && (design?.mode === "cards" || design?.mode === "blog" ? CHANNELS[design.mode] : CHANNELS.poster)].filter(Boolean);
  if (row.version) return `릴스 ${row.version.n}차 확인 전`;
  return made.length ? `${[...new Set(made)].join(" · ")} 편집 중` : row.media.length ? `자료 ${row.media.length}개` : "시작 전";
}

type PicProps = { row: ProjectRow; design?: SiteDesign; as?: "poster" | "reels"; /** 높이와 그림자 */ className?: string };
/** 작업물의 실제 모습. 높이에 맞추고 폭은 결과물 비율을 따른다 */
export function WorkPic({ row, design, as, className }: PicProps) {
  const kind = as ?? kindOf(row, design);
  const heavy = kind === "poster" || kind === "reels";
  const [project, setProject] = useState<Project | null>(null);
  useEffect(() => {
    if (!heavy) return;
    let off = false;
    void window.studio.open(row.id).then((p) => !off && setProject(readProject(p)), () => undefined);
    return () => void (off = true);
  }, [heavy, row.id, row.updatedAt]);
  const look = cn("block w-auto max-w-full overflow-hidden rounded-print shadow-object", className);
  if (kind === "poster") return project?.poster ? <PosterPic project={project} poster={project.poster} out={spotOf(row.id).out ?? "door"} className={look} /> : <span className={cn(look, "aspect-[5/7]")} style={{ background: row.poster?.band }} />;
  if (kind === "reels") return project?.edit ? <Screen project={project} edit={project.edit} t={spotOf(row.id).t ?? 0.25} className={look} /> : <Still project={row.id} frame={row.frame} cover={row.cover} className={cn(look, "aspect-[9/16] bg-ink")} />;
  if (kind === "site") return <img src={design?.thumb ?? (row.draft ? mediaUrl(row.id, row.draft.file) : "")} alt="" className={cn(look, "object-contain")} />;
  if (kind === "media") return <Still project={row.id} frame={row.frame} cover={row.cover} className={cn(look, "aspect-[4/5] bg-ink")} />;
  return <span className={cn(look, "aspect-[4/5] bg-surface p-4 text-left text-sm leading-relaxed whitespace-pre-wrap")}>{row.words}</span>;
}

/** 목록의 가로로 넓은 그림. 저장한 결과물의 가운데를 칸에 채운다 */
export function WidePic({ row, design }: { row: ProjectRow; design?: SiteDesign }) {
  const kind = kindOf(row, design);
  if (kind === "reels" || kind === "media") return <Still project={row.id} frame={row.frame} cover={row.cover} className="block h-full w-full" />;
  if (kind === "site") return <img src={design?.thumb ?? (row.draft ? mediaUrl(row.id, row.draft.file) : "")} alt="" className="h-full w-full object-cover" />;
  if (kind === "words") return <span className="block h-full w-full overflow-hidden p-5 text-left text-sm leading-relaxed whitespace-pre-wrap">{row.words || (row.chat && "제작 대화")}</span>;
  return (
    <span className="grid h-full w-full place-items-center overflow-hidden" style={{ background: row.poster?.band }}>
      <WorkPic row={row} design={design} className="h-auto w-full rounded-none shadow-none" />
    </span>
  );
}

/** 편집한 릴스의 그 순간 (그 장면의 원본 하나만 연다) */
function Screen({ project, edit, t, className }: { project: Project; edit: EditPlan; t: number; className?: string }) {
  const [only] = useState(() => ({ id: project.id, sources: project.sources.filter((s) => s.id === shownAt(edit, t)?.source) }));
  const { opened } = useOpened(only);
  const { canvas } = usePlayer({ project, edit, media: opened, start: t });
  return <canvas ref={canvas} width={W / 2} height={H / 2} className={cn(className, "bg-ink")} />;
}
