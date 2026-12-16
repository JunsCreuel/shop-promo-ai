import { useEffect, useMemo, useRef, useState } from "react";
import { openMedia } from "@/components/reels/clips";
import { seek } from "@/components/reels/encodeReel";
import { drawPoster, loadPosterFonts, measure, swatches, type Still } from "@/components/poster/drawPoster";
import { layPoster, type Laid } from "@/lib/poster/layout";
import { WORD_BANDS, UNIT, heightOf, leadOf, newPoster, photoOf, textsOf, type OutId, type PartId, type PhotoLook, type Poster } from "@/lib/poster/poster";
import type { Brief } from "@/lib/reels/brief";
import type { Source } from "@/lib/reels/source";
import { chosen, isVideo, mediaUrl, type Project } from "./project";

/** 포스터 사진을 원래 크기로 연다. 영상은 고른 화면 한 장을 떼어 온다 */
export async function openStill(project: string, photo: Pick<PhotoLook, "source" | "at">): Promise<Still> {
  const [m] = await openMedia(mediaUrl(project, photo.source), isVideo(photo.source));
  if (m.kind === "photo") return { el: m.el, w: m.el.naturalWidth, h: m.el.naturalHeight };
  await seek(m.el, Math.min(photo.at, Math.max(0, m.length - 0.05)));
  const c = document.createElement("canvas");
  [c.width, c.height] = [m.el.videoWidth, m.el.videoHeight];
  c.getContext("2d")?.drawImage(m.el, 0, 0);
  return { el: c, w: c.width, h: c.height };
}

/** 고른 사진 한 장. 다음 것이 열릴 때까지 앞의 것을 둔다 */
export function useStill(project: string, photo: PhotoLook): { still: Still | null; lost: boolean } {
  const key = `${photo.source}@${photo.at}`;
  const [got, setGot] = useState<{ key: string; source: string; still: Still | null }>({ key: "", source: "", still: null });
  useEffect(() => {
    if (key.startsWith("@")) return;
    let off = false;
    const [source, at] = [key.slice(0, key.lastIndexOf("@")), Number(key.slice(key.lastIndexOf("@") + 1))];
    openStill(project, { source, at }).then(
      (still) => !off && setGot({ key, source, still }),
      () => !off && setGot({ key, source, still: null }),
    );
    return () => void (off = true);
  }, [project, key]);
  return { still: photo.source && got.source === photo.source ? got.still : null, lost: Boolean(photo.source) && got.key === key && !got.still };
}

/** 글꼴이 준비된 뒤의 배치. stand = 문구가 하나도 없을 때 자리를 보일 이름들 */
export function useLaid(poster: Poster, out: OutId, brief: Brief, stand?: Record<PartId, string>): { laid: Laid; texts: Record<PartId, string>; ready: boolean } {
  const texts = useMemo(() => stand ?? textsOf(poster, brief), [poster, brief, stand]);
  const [fonts, setFonts] = useState(0);
  const all = Object.values(texts).join("");
  useEffect(() => {
    let off = false;
    void loadPosterFonts(texts).then(() => !off && setFonts((n) => n + 1));
    return () => void (off = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 글이 같으면 다시 부르지 않는다
  }, [all]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 글꼴이 들어오면 폭을 다시 잰다
  const laid = useMemo(() => layPoster(poster, out, heightOf(poster, out), texts, measure), [poster, out, texts, fonts]);
  return { laid, texts, ready: fonts > 0 };
}
export const bleedOf = (p: Poster, out: OutId) => (out === "door" && p.print ? (p.print.bleed / p.print.w) * UNIT : 0);

/** 화면에 보이는 포스터 (재단한 뒤 모습) */
export function PosterCanvas({ poster, out, laid, still, className }: { poster: Poster; out: OutId; laid: Laid; still: Still | null; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [w, h] = [1200, Math.round((1200 * laid.h) / laid.w)];
  useEffect(() => {
    if (canvas.current) drawPoster(canvas.current, { laid, band: poster.band, photo: poster.outs[out].photo, still, bleed: bleedOf(poster, out) });
  }, [poster, out, laid, still, w, h]);
  return <canvas ref={canvas} width={w} height={h} aria-label="포스터 미리 보기" className={className} />;
}
/** 보기만 하는 포스터 */
export function PosterPic({ project, poster, out, className }: { project: Project; poster: Poster; out: OutId; className?: string }) {
  const { laid } = useLaid(poster, out, project.brief);
  const { still } = useStill(project.id, poster.outs[out].photo);
  return <PosterCanvas poster={poster} out={out} laid={laid} still={still} className={className} />;
}

/** 자료에서 뽑은 바탕색 */
export async function bandOf(project: string, s: Source): Promise<string> {
  const still = await openStill(project, photoOf(s)).catch(() => null);
  return still ? swatches(still)[0] : s.tone;
}
/** 첫 포스터. 받은 자료가 있으면 그 사진으로, 없으면 글자만으로 */
export async function firstPoster(project: Project): Promise<Poster> {
  const lead = leadOf(chosen(project));
  return lead ? newPoster(lead, await bandOf(project.id, lead)) : newPoster(null, WORD_BANDS[0]);
}

const jpeg = (c: HTMLCanvasElement) =>
  new Promise<Uint8Array>((ok, fail) =>
    c.toBlob((b) => (b ? void b.arrayBuffer().then((a) => ok(new Uint8Array(a)), fail) : fail(new Error("canvas"))), "image/jpeg", 0.95),
  );
/** 파일로 쓸 포스터 그림. bleed 는 재단 여백까지 그릴 때 */
export async function renderPoster(poster: Poster, out: OutId, laid: Laid, still: Still | null, size: { w: number; h: number }): Promise<{ data: Uint8Array; thumb: string }> {
  const scene = { laid, band: poster.band, photo: poster.outs[out].photo, still, bleed: bleedOf(poster, out) };
  const c = document.createElement("canvas");
  [c.width, c.height] = [size.w, size.h];
  drawPoster(c, scene, true);
  const data = await jpeg(c);
  [c.width, c.height] = [160, Math.round((160 * laid.h) / laid.w)];
  drawPoster(c, scene);
  return { data, thumb: c.toDataURL("image/jpeg", 0.8) };
}
