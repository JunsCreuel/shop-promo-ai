import { useCallback, useEffect, useRef, useState } from "react";
import { DUCK } from "@/components/reels/mixSound";
import { clipTime, cue, drawEdit, loadReelFont, type ReelMedia } from "@/components/reels/drawReel";
import { cutAt, editSeconds, type EditPlan } from "@/lib/reels/edit";
import { mediaUrl, type Project } from "./project";

/** 편집 계획 미리 보기: 멈춘 화면 한 장과 소리 있는 재생. words = false 면 글자를 빼고 보인다 */
export function usePlayer({ project, edit, media, off = false, words = true, start = 0 }: { project: Project; edit: EditPlan; media: ReadonlyMap<string, ReelMedia>; off?: boolean; words?: boolean; /** 처음 보일 때 */ start?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [time, setTime] = useState(start);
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
  /** 한 장면만 다시 볼 때 멈출 때 (없으면 끝까지) */
  const until = useRef<{ to: number; back: number } | null>(null);
  const [round, setRound] = useState(0);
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
    let ready = -1;
    const pause = () => media.forEach((m) => m.kind === "video" && m.el.pause());
    const tick = () => {
      const now = (performance.now() - begin) / 1000;
      from.current = now;
      const part = until.current;
      if (now >= (part ? Math.min(part.to, length) : length)) {
        from.current = part?.back ?? 0;
        setPlaying(false);
        setTime(part?.back ?? 0);
        return;
      }
      const at = cutAt(edit, now);
      const cut = edit.cuts[at.index];
      if (music) {
        const sound = live.current.music;
        const under = sound?.under && cut.volume > 0 && live.current.sources.find((s) => s.id === cut.source)?.hasSound;
        music.volume = (sound?.volume ?? 0) * (under ? DUCK : 1) * Math.min(1, Math.max(0, length - now));
      }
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
      // 다음 장면이 다른 영상이면 미리 그 자리로 옮겨 둔다
      const next = edit.cuts[at.index + 1];
      if (next && next.source !== cut.source && ready !== at.index + 1 && cut.seconds - at.local < 0.5) {
        ready = at.index + 1;
        const n = media.get(next.source);
        if (n?.kind === "video") cue(n.el, clipTime(n, next.from));
      }
      // 옮기는 중인 영상에는 앞 자리의 화면이 남아 있다. 새 화면이 나온 뒤에 그린다
      if (m?.kind !== "video" || !m.el.seeking) draw(now);
      setTime(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      pause();
      music?.pause();
    };
  }, [run, edit, media, length, draw, musicFile, round]);

  const seek = useCallback((to: number) => {
    setPlaying(false);
    setTime(Math.max(0, to));
  }, []);
  const toggle = useCallback(() => {
    from.current = t;
    until.current = null;
    setPlaying((p) => !p);
  }, [t]);
  /** at 부터 to 까지만 재생하고 back 으로 돌아온다 */
  const playPart = useCallback((at: number, to: number, back = at) => {
    from.current = at;
    until.current = { to, back };
    setTime(at);
    setPlaying(true);
    setRound((n) => n + 1);
  }, []);
  return { canvas, t, length, playing: run, seek, toggle, playPart };
}

function playSound(el: HTMLVideoElement, volume: number) {
  el.muted = volume <= 0;
  el.volume = volume;
}
