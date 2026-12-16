import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { levelAt, levelsOf } from "@/components/reels/mixSound";
import { clipTime, cue, drawEdit, loadReelFont, type ReelMedia } from "@/components/reels/drawReel";
import { cutAt, editSeconds, onFrame, type EditPlan } from "@/lib/reels/edit";
import { shownAt, wordsOf } from "@/lib/reels/lanes";
import { soundsOf, type Project } from "./project";

/** 소리 파일을 미리 여는 초 */
const AHEAD = 0.6;

type PlayerProps = { project: Project; edit: EditPlan; media: ReadonlyMap<string, ReelMedia>; /** 덮는 화면의 원본. 장면과 같은 파일이어도 따로 움직인다 */ overs?: ReadonlyMap<string, ReelMedia>; off?: boolean; words?: boolean; /** 처음 보일 때 */ start?: number };
/** 편집 계획 미리 보기: 멈춘 화면 한 장과 소리 있는 재생. words = false 면 글자를 빼고 보인다 */
export function usePlayer({ project, edit, media, overs = media, off = false, words = true, start = 0 }: PlayerProps) {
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
      drawEdit(g, edit, media, accent, at, (id) => sources.find((s) => s.id === id)?.tone ?? "#111111", words, overs);
    },
    [edit, media, overs, accent, sources, words],
  );

  useEffect(() => {
    if (run || off) return;
    let alive = true;
    const shown = shownAt(edit, t);
    const m = shown ? (shown.over ? overs : media).get(shown.source) : undefined;
    const show = () => alive && draw(t);
    void loadReelFont(wordsOf(edit).join(" ")).then(show);
    if (!shown || m?.kind !== "video") return () => void (alive = false);
    const el = m.el;
    // 새 화면이 나온 뒤에도 한 번 더 그린다 (옮기기 전 화면이 남는 것을 막음)
    const frame = el.requestVideoFrameCallback(show);
    el.addEventListener("seeked", show);
    cue(el, clipTime(m, shown.from + shown.local));
    return () => {
      alive = false;
      el.cancelVideoFrameCallback(frame);
      el.removeEventListener("seeked", show);
    };
  }, [run, off, edit, media, overs, t, draw]);

  // 재생하는 동안 바뀐 소리 크기도 따라가게 최신 값을 읽는다
  const parts = useMemo(() => soundsOf({ id: project.id, sources, music: project.music }, edit).map((p) => ({ ...p, levels: levelsOf(p, length) })), [project.id, sources, project.music, edit, length]);
  const live = useRef(parts);
  useEffect(() => void (live.current = parts), [parts]);
  const from = useRef(0);
  /** 한 장면만 다시 볼 때 멈출 때 (없으면 끝까지) */
  const until = useRef<{ to: number; back: number } | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!run) return;
    const begin = performance.now() - from.current * 1000;
    /** 소리 줄과 음악: 조각마다 하나. 장면의 촬영 소리는 그 영상이 낸다 */
    const heard = new Map<string, HTMLAudioElement>();
    const clock = () => (performance.now() - begin) / 1000;
    const sound = (now: number) => {
      const on = new Set<string>();
      for (const p of live.current) {
        // 곧 나올 소리는 미리 열어 그 자리에 세워 둔다 (열고 나서 틀면 그만큼 늦게 들린다)
        if (p.cut !== undefined || now < p.start - AHEAD || now >= p.start + p.seconds) continue;
        const key = `${p.url}@${p.start}@${p.offset}`;
        on.add(key);
        let a = heard.get(key);
        if (!a) {
          const el = new Audio(p.url);
          a = el;
          el.preload = "auto";
          el.loop = p.loop === true;
          const spot = () => {
            const at = p.offset + Math.max(0, clock() - p.start);
            return p.loop && Number.isFinite(el.duration) && el.duration > 0 ? at % el.duration : at;
          };
          el.onloadedmetadata = () => void (el.currentTime = spot());
          // 소리가 나기 시작한 때 한 번만 어긋난 만큼 맞춘다
          el.onplaying = () => {
            el.onplaying = null;
            if (Math.abs(el.currentTime - spot()) > 0.03) el.currentTime = spot() + 0.02;
          };
          heard.set(key, el);
        }
        a.volume = Math.min(1, Math.max(0, levelAt(p.levels, now)));
        if (now >= p.start && a.paused && a.readyState > 0) void a.play().catch(() => undefined);
      }
      for (const [key, a] of heard) {
        if (on.has(key)) continue;
        a.pause();
        heard.delete(key);
      }
    };
    let raf = 0;
    let shown = -1;
    let ready = -1;
    let top: string | null = null;
    const still = (all: ReadonlyMap<string, ReelMedia>) => all.forEach((m) => m.kind === "video" && m.el.pause());
    const pause = () => still(media);
    const tick = () => {
      const now = clock();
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
      sound(now);
      const m = media.get(cut.source);
      if (at.index !== shown) {
        pause();
        shown = at.index;
        if (m?.kind === "video") {
          cue(m.el, clipTime(m, cut.from + at.local));
          void m.el.play().catch(() => undefined);
        }
      }
      if (m?.kind === "video") {
        const own = live.current.find((p) => p.cut === at.index);
        const level = own ? levelAt(own.levels, now) : 0;
        m.el.muted = !own;
        m.el.volume = Math.min(1, Math.max(0, level));
      }
      // 다음 장면이 다른 영상이면 미리 그 자리로 옮겨 둔다
      const next = edit.cuts[at.index + 1];
      if (next && next.source !== cut.source && ready !== at.index + 1 && cut.seconds - at.local < 0.5) {
        ready = at.index + 1;
        const n = media.get(next.source);
        if (n?.kind === "video") cue(n.el, clipTime(n, next.from));
      }
      const pic = shownAt(edit, now);
      const over = pic?.over ? overs.get(pic.source) : undefined;
      if (pic && pic.over !== top) {
        still(overs === media ? new Map() : overs);
        top = pic.over;
        if (over?.kind === "video") {
          over.el.muted = true;
          cue(over.el, clipTime(over, pic.from + pic.local));
          void over.el.play().catch(() => undefined);
        }
      }
      // 옮기는 중인 영상에는 앞 자리의 화면이 남아 있다. 새 화면이 나온 뒤에 그린다
      const seen = pic?.over ? over : m;
      if (seen?.kind !== "video" || !seen.el.seeking) draw(now);
      setTime(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      pause();
      still(overs);
      heard.forEach((a) => a.pause());
      heard.clear();
    };
  }, [run, edit, media, overs, length, draw, round]);

  const seek = useCallback((to: number) => {
    setPlaying(false);
    setTime(Math.max(0, onFrame(to)));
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
