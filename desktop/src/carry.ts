import { openMedia } from "@/components/reels/clips";
import { seek } from "@/components/reels/encodeReel";
import type { Source } from "@/lib/reels/source";
import { mediaUrl } from "./project";

const LONG = 1600;
/** 다른 형식에 건넬 사진 (긴 변 1600). 영상은 그 안의 한 화면을 뽑는다. 원본 파일은 이 컴퓨터를 떠나지 않는다. 장수를 넘었거나 열지 못한 자료는 left 로 알린다 */
export async function carryPhotos(project: string, sources: readonly Source[], most: number): Promise<{ photos: string[]; /** 건네지 못한 자료 */ left: Source[] }> {
  // 사진이 먼저, 모자라면 영상에서
  const order = [...sources.filter((s) => s.kind === "photo"), ...sources.filter((s) => s.kind === "video")].slice(0, most);
  const out: string[] = [];
  const sent = new Set<string>();
  for (const s of order) {
    const [m] = await openMedia(mediaUrl(project, s.id), s.kind === "video").catch(() => [null]);
    if (!m) continue;
    if (m.kind === "video") await seek(m.el, s.moments.find((x) => x.kind === "reveal")?.at ?? m.length / 2);
    const k = Math.min(1, LONG / Math.max(s.width, s.height));
    const c = document.createElement("canvas");
    c.width = Math.round(s.width * k);
    c.height = Math.round(s.height * k);
    c.getContext("2d")?.drawImage(m.el, 0, 0, c.width, c.height);
    out.push(c.toDataURL("image/jpeg", 0.88));
    sent.add(s.id);
  }
  return { photos: out, left: sources.filter((s) => !sent.has(s.id)) };
}

/** 고른 사진 파일을 긴 변 1600 JPEG 로 (시안의 사진 교체) */
export async function fileJpeg(file: File): Promise<string> {
  const pic = await createImageBitmap(file);
  const k = Math.min(1, LONG / Math.max(pic.width, pic.height));
  const c = document.createElement("canvas");
  c.width = Math.round(pic.width * k);
  c.height = Math.round(pic.height * k);
  c.getContext("2d")?.drawImage(pic, 0, 0, c.width, c.height);
  pic.close();
  return c.toDataURL("image/jpeg", 0.88);
}
