import { useEffect, useRef, useState } from "react";
import { openMedia } from "@/components/reels/clips";
import { seek } from "@/components/reels/encodeReel";
import type { Source } from "@/lib/reels/source";
import { mediaUrl } from "./project";

/** 원본 영상에서 고르게 뽑은 작은 화면들 */
export type Strip = { at: number; src: string }[];
export type Strips = ReadonlyMap<string, Strip>;

async function readStrip(url: string, length: number): Promise<Strip> {
  const [media] = await openMedia(url, true);
  if (media.kind !== "video") return [];
  const c = document.createElement("canvas");
  c.width = 144;
  c.height = 256;
  const k = Math.max(c.width / media.el.videoWidth, c.height / media.el.videoHeight);
  const [w, h] = [media.el.videoWidth * k, media.el.videoHeight * k];
  const count = Math.min(24, Math.max(6, Math.ceil(length / 2)));
  const out: Strip = [];
  for (let i = 0; i < count; i++) {
    const at = ((i + 0.5) * length) / count;
    await seek(media.el, at);
    c.getContext("2d")?.drawImage(media.el, (c.width - w) / 2, (c.height - h) / 2, w, h);
    out.push({ at, src: c.toDataURL("image/jpeg", 0.7) });
  }
  return out;
}

/** 영상 원본마다 한 번씩만 뽑는다 (하나씩 차례로) */
export function useStrips(project: string, sources: readonly Source[]): Strips {
  const [strips, setStrips] = useState<Strips>(new Map());
  const asked = useRef(new Set<string>());
  const line = useRef(Promise.resolve());
  useEffect(() => {
    for (const s of sources) {
      if (s.kind !== "video" || asked.current.has(s.id)) continue;
      asked.current.add(s.id);
      line.current = line.current.then(() =>
        readStrip(mediaUrl(project, s.id), s.length).then(
          (strip) => setStrips((all) => new Map(all).set(s.id, strip)),
          () => undefined,
        ),
      );
    }
  }, [project, sources]);
  return strips;
}

/** 그 시각에 가장 가까운 화면 (아직 없으면 원본 그림) */
export const frameAt = (strips: Strips, s: Pick<Source, "id" | "thumb"> | undefined, at: number): string => {
  const strip = s && strips.get(s.id);
  if (!strip?.length) return s?.thumb ?? "";
  return strip.reduce((a, b) => (Math.abs(b.at - at) < Math.abs(a.at - at) ? b : a)).src;
};
