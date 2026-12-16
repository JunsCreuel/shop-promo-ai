import { useCallback, useEffect, useRef, useState } from "react";
import { clipTime, cue, drawEdit, loadReelFont, type ReelMedia } from "@/components/reels/drawReel";
import { cutAt, editSeconds, type EditPlan } from "@/lib/reels/edit";
import { mediaUrl, type Project } from "./project";

/** 편집 계획 미리 보기: 멈춘 화면 한 장과 소리 있는 재생. words = false 면 글자를 빼고 보인다 */
export function usePlayer({ project, edit, media, off = false, words = true }: { project: Project; edit: EditPlan; media: ReadonlyMap<string, ReelMedia>; off?: boolean; words?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const length = editSeconds(edit);
  const t = Math.max(0, Math.min(time, length - 0.01));
  const run = playing && !off && edit.cuts.length > 0;
  const { accent, sources } = project;

  const draw = useCallback(
    (at: number) => {
      const g = canvas.current?.getContext("2d");
      if (!g) return;
      g.setTransform(g.canvas.width / 1080, 0, 0, g.canvas.width / 1080, 0, 0);
      drawEdit(g, edit, media, accent, at, (id) => sources.find((s) => s.id === id)?.tone ?? "#111111", words);
    },
    [edit, media, accent, sources, words],
  );

  useEffect(() => {
    if (run || off) return;
    let alive = true;
    const at = cutAt(edit, t);
    const cut = edit.cuts[at.index];
    const m = cut && media.get(cut.source);
    const show = () => alive && draw(t);
    void loadReelFont(edit.cuts.flatMap((c) => c.texts.map((x) => x.text)).join(" ")).then(show);
    if (m?.kind !== "video") return () => void (alive = false);
    const el = m.el;
    // 새 화면이 나온 뒤에도 한 번 더 그린다 (옮기기 전 화면이 남는 것을 막음)
    const frame = el.requestVideoFrameCallback(show);
    el.addEventListener("seeked", show);
    cue(el, clipTime(m, cut.from + at.local));
    return () => {
      alive = false;
      el.cancelVideoFrameCallback(frame);
      el.removeEventListener("seeked", show);
    };
  }, [run, off, edit, media, t, draw]);

  // 재생하는 동안 바뀐 소리 크기도 따라가게 최신 값을 읽는다
  const live = useRef(project);
  useEffect(() => void (live.current = project), [project]);
  const from = useRef(0);
  const musicFile = project.music?.file;
  useEffect(() => {
    if (!run) return;
    const begin = performance.now() - from.current * 1000;
    const music = musicFile ? new Audio(mediaUrl(live.current.id, musicFile)) : null;
    if (music) {
      music.loop = true;
      music.onloadedmetadata = () => {
        music.currentTime = Number.isFinite(music.duration) && music.duration > 0 ? ((performance.now() - begin) / 1000) % music.duration : 0;
        void music.play().catch(() => undefined);
      };
    }
    let raf = 0;
    let shown = -1;
    const pause = () => media.forEach((m) => m.kind === "video" && m.el.pause());
    const tick = () => {
      const now = (performance.now() - begin) / 1000;
      from.current = now;
      if (now >= length) {
        from.current = 0;
        setPlaying(false);
        setTime(0);
        return;
      }
      if (music) music.volume = (live.current.music?.volume ?? 0) * Math.min(1, Math.max(0, length - now));
      const at = cutAt(edit, now);
      const cut = edit.cuts[at.index];
      const m = media.get(cut.source);
      if (at.index !== shown) {
        pause();
        shown = at.index;
        if (m?.kind === "video") {
          cue(m.el, clipTime(m, cut.from + at.local));
          void m.el.play().catch(() => undefined);
        }
      }
      if (m?.kind === "video") playSound(m.el, cut.volume);
      draw(now);
      setTime(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      pause();
      music?.pause();
    };
  }, [run, edit, media, length, draw, musicFile]);

  const seek = useCallback((to: number) => {
    setPlaying(false);
    setTime(Math.max(0, to));
  }, []);
  const toggle = useCallback(() => {
    from.current = t;
    setPlaying((p) => !p);
  }, [t]);
  return { canvas, t, length, playing: run, seek, toggle };
}

function playSound(el: HTMLVideoElement, volume: number) {
  el.muted = volume <= 0;
  el.volume = volume;
}
