import type { Accent } from "@/components/reels/drawReel";
import type { SoundPart } from "@/components/reels/mixSound";
import { emptyBrief, type Brief } from "@/lib/reels/brief";
import { cutAt, cutStart, editSeconds, round1, type Cut, type EditPlan } from "@/lib/reels/edit";
import type { Shape } from "@/lib/reels/habit";
import type { Source } from "@/lib/reels/source";

export type Music = { file: string; name: string; volume: number; beats: number[] };
export type Project = {
  id: string;
  name: string;
  cover: string;
  brief: Brief;
  /** 작업 폴더에 복사한 원본 (id = 파일 이름) */
  sources: Source[];
  /** 견줄 두 안 */
  plans: EditPlan[];
  /** 고른 안을 옮겨 와 다듬는 편집 계획 */
  edit: EditPlan | null;
  accent: Accent;
  music: Music | null;
  post: string;
  shape: Shape | null;
};

export const MAX_SOURCES = 12;
export const MAX_CUTS = 30;
export const MIN_SECONDS = 0.5;
const STILL_MAX = 15;

export const newProject = (): Project => ({ id: crypto.randomUUID(), name: "새 릴스", cover: "", brief: emptyBrief(), sources: [], plans: [], edit: null, accent: "white", music: null, post: "", shape: null });
export const mediaUrl = (project: string, file: string) => `/media/${project}/${file}`;
export const isVideo = (file: string) => /\.(mp4|mov|m4v|webm)$/.test(file);

type Cuts = readonly Cut[];
/** 원본에서 쓸 수 있는 가장 긴 길이. 글을 읽는 동안 마지막 화면이 남는 컷은 그대로 둔다 */
const maxSeconds = (c: Cut, length: number) => (length ? Math.max(c.seconds, length - c.from, MIN_SECONDS) : STILL_MAX);
export const clampSeconds = (c: Cut, seconds: number, length: number) => round1(Math.min(maxSeconds(c, length), Math.max(MIN_SECONDS, seconds)));

/** 왼쪽 끝을 끌 때: 끝나는 자리는 그대로 두고 시작만 옮긴다 (사진은 길이만) */
export function trimStart(c: Cut, by: number, length: number): Cut {
  if (!length) return { ...c, seconds: clampSeconds(c, c.seconds - by, 0) };
  const from = round1(c.from + Math.max(-c.from, Math.min(c.seconds - MIN_SECONDS, by)));
  return { ...c, from, seconds: round1(Math.max(MIN_SECONDS, c.seconds - (from - c.from))) };
}

/** 시각 t 에서 컷을 둘로 나눈다. 글은 나뉜 자리에 맞춰 이어진다. 끝에 너무 가까우면 null */
export function splitAt(cuts: Cuts, t: number, video: (source: string) => boolean): Cut[] | null {
  const at = cutAt({ cuts: [...cuts] }, t);
  const c = cuts[at.index];
  const left = round1(at.local);
  if (!c || cuts.length >= MAX_CUTS || left < MIN_SECONDS || c.seconds - left < MIN_SECONDS) return null;
  const first: Cut = { ...c, seconds: left, texts: c.texts.filter((x) => x.from < left).map((x) => ({ ...x, to: x.to !== null && x.to < left ? x.to : null })) };
  const second: Cut = {
    ...c,
    id: crypto.randomUUID(),
    from: video(c.source) ? round1(c.from + left) : 0,
    seconds: round1(c.seconds - left),
    texts: c.texts.filter((x) => (x.to ?? c.seconds) > left).map((x) => ({ ...x, from: Math.max(0, round1(x.from - left)), to: x.to === null ? null : round1(x.to - left) })),
  };
  return [...cuts.slice(0, at.index), first, second, ...cuts.slice(at.index + 1)];
}

/** from 자리의 컷을 to 자리 앞으로 (to = 0..길이) */
export function moveCut(cuts: Cuts, from: number, to: number): Cut[] {
  const next = [...cuts];
  const [one] = next.splice(from, 1);
  next.splice(to > from ? to - 1 : to, 0, one);
  return next;
}

export function soundsOf(p: Project, edit: EditPlan): SoundPart[] {
  const parts: SoundPart[] = edit.cuts.flatMap((c, n) => {
    const s = p.sources.find((x) => x.id === c.source);
    return s?.hasSound && c.volume > 0 ? [{ url: mediaUrl(p.id, c.source), start: cutStart(edit, n), offset: c.from, seconds: c.seconds, volume: c.volume }] : [];
  });
  if (p.music && p.music.volume > 0) parts.push({ url: mediaUrl(p.id, p.music.file), start: 0, offset: 0, seconds: editSeconds(edit), volume: p.music.volume, loop: true, fadeOut: 1 });
  return parts;
}
