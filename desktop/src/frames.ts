import { useEffect, useId, useSyncExternalStore } from "react";
import { openMedia } from "@/components/reels/clips";
import { seek } from "@/components/reels/encodeReel";
import { FPS, sourceAt } from "@/lib/reels/edit";
import type { Source } from "@/lib/reels/source";
import { isVideo, mediaUrl } from "./project";

/** 원본의 한 순간. at = 원본에서의 초 */
export type Spot = { source: string; at: number };
export type Frame = { src: string } | "failed" | null;
const TALL = 224;
const KEEP = 600;
const keyOf = (s: Spot) => `${s.source}@${Math.floor(s.at * FPS + 1e-6)}`;

/**
 * 원본 영상에서 화면이 필요한 시각만 뽑아 둔다. 저장 · 미리 보기와 같은 시각 계산을 거쳐 온 값만 받는다.
 * 그림은 시각으로 찾으므로 늦게 온 것이 다른 자리에 들어가지 않는다. 아직 없으면 null, 읽지 못했으면 "failed".
 */
export class Frames {
  private done = new Map<string, string | "failed">();
  private wants = new Map<string, readonly Spot[]>();
  private open = new Map<string, Promise<{ el: HTMLVideoElement; length: number }>>();
  private heard = new Set<() => void>();
  private busy = false;
  version = 0;
  constructor(private project: string) {}

  listen = (fn: () => void) => {
    this.heard.add(fn);
    return () => void this.heard.delete(fn);
  };
  now = () => this.version;
  private tell() {
    this.version++;
    this.heard.forEach((fn) => fn());
  }
  /** 이 화면에 보일 순간들. 가장 나중에 부른 쪽부터 뽑는다 */
  want(owner: string, spots: readonly Spot[] | null) {
    this.wants.delete(owner);
    if (spots?.length) this.wants.set(owner, spots);
    if (!this.busy) void this.work();
  }
  at(s: Spot): Frame {
    const got = this.done.get(keyOf(s));
    return got === undefined ? null : got === "failed" ? got : { src: got };
  }
  retry = () => {
    for (const [k, v] of this.done) if (v === "failed") this.done.delete(k);
    this.open.clear();
    this.tell();
    if (!this.busy) void this.work();
  };
  private next(): Spot | undefined {
    for (const spots of [...this.wants.values()].reverse()) {
      const s = spots.find((x) => isVideo(x.source) && !this.done.has(keyOf(x)));
      if (s) return s;
    }
    return undefined;
  }
  private video(id: string) {
    const known = this.open.get(id);
    if (known) return known;
    const next = openMedia(mediaUrl(this.project, id), true).then(([m]) => {
      if (m.kind !== "video") throw new Error("video");
      return { el: m.el, length: m.length };
    });
    this.open.set(id, next);
    return next;
  }
  private async work() {
    this.busy = true;
    for (let s = this.next(); s; s = this.next()) {
      const got = await this.read(s).catch(() => "failed" as const);
      this.done.set(keyOf(s), got);
      if (this.done.size > KEEP) this.done.delete(this.done.keys().next().value ?? "");
      this.tell();
    }
    this.busy = false;
  }
  private async read(s: Spot): Promise<string> {
    const { el, length } = await this.video(s.source);
    const to = sourceAt(Math.floor(s.at * FPS + 1e-6) / FPS, 0, length);
    for (let n = 0; n < 2; n++) {
      await seek(el, to);
      if (el.readyState >= 2 && Math.abs(el.currentTime - to) < 0.1) {
        const c = document.createElement("canvas");
        c.height = TALL;
        c.width = Math.max(1, Math.round((TALL * el.videoWidth) / el.videoHeight));
        c.getContext("2d")?.drawImage(el, 0, 0, c.width, c.height);
        return c.toDataURL("image/jpeg", 0.8);
      }
    }
    throw new Error("frame");
  }
}

/** 보일 순간을 맡기고, 뽑히는 대로 다시 그린다 */
export function useFrames(frames: Frames, spots: readonly Spot[]): (s: Spot) => Frame {
  const id = useId();
  const key = spots.map(keyOf).join("|");
  useEffect(() => {
    // 끄는 동안 지나가는 자리는 뽑지 않는다
    const timer = setTimeout(() => frames.want(id, spots), 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 순간이 같으면 다시 맡기지 않는다
  }, [frames, id, key]);
  useEffect(() => () => frames.want(id, null), [frames, id]);
  useSyncExternalStore(frames.listen, frames.now);
  return (s) => frames.at(s);
}

/** 원본 한 편을 고르게 훑는 순간들 */
export const evenly = (s: Pick<Source, "id" | "length">, count = Math.min(24, Math.max(8, Math.ceil(s.length * 2)))): Spot[] => Array.from({ length: count }, (_, i) => ({ source: s.id, at: ((i + 0.5) * s.length) / count }));
