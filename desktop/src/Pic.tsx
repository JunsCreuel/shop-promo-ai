import { H, W, place, type Cut } from "@/lib/reels/edit";
import type { Source } from "@/lib/reels/source";
import { cn } from "@/lib/utils/cn";
import type { Frame } from "./frames";
import { mediaUrl } from "./project";

type PicProps = { project: string; source: Source | undefined; view: Cut["frame"]; /** 영상에서 뽑은 화면 (사진은 원본 그대로) */ frame: Frame; className?: string };
/** 완성 화면과 같은 구도로 자른 세로 9:16 작은 화면. 아직 못 읽은 화면을 원본 색으로 꾸미지 않는다 */
export function Pic({ project, source: s, view, frame, className }: PicProps) {
  const src = s?.kind === "photo" ? mediaUrl(project, s.id) : frame && frame !== "failed" ? frame.src : "";
  const p = s && src ? place(view, s.width, s.height) : null;
  return (
    <span data-frame={src ? "ready" : frame === "failed" ? "failed" : "wait"} className={cn("relative block aspect-[9/16] shrink-0 overflow-hidden", p ? "bg-ink" : "bg-line", className)}>
      {p && (
        <span className="absolute inset-x-0 overflow-hidden" style={{ top: `${(p.top / H) * 100}%`, height: `${(p.height / H) * 100}%` }}>
          <img src={src} alt="" draggable={false} className="absolute max-w-none" style={{ left: `${(p.x / W) * 100}%`, width: `${(p.w / W) * 100}%`, top: `${((p.y - p.top) / p.height) * 100}%`, height: `${(p.h / p.height) * 100}%` }} />
        </span>
      )}
      {frame === "failed" && <span className="absolute inset-0 grid place-items-center text-sm font-bold text-danger">!</span>}
    </span>
  );
}
