import { LANES, cutAt, cutStart, editSeconds, onFrame, sec, type Cut, type CutText, type EditPlan, type Frame, type Lane, type Line, type Over, type Sound, type Tone } from "./edit";

/**
 * 장면 · 덮는 화면 · 자막 · 소리를 따로 고치는 계산. 미리 보기 · 타임라인 · 저장이 모두 여기 값만 쓴다.
 * 한 줄을 고친 결과가 잠근 줄을 건드리면 blockedBy 가 그 줄을 알려 주고, 화면은 고치지 않는다.
 */
export const MAX_CUTS = 30;
export const MIN_SECONDS = 0.5;
const STILL_MAX = 15;

/** 원본의 길이 (사진은 0) */
export type LengthOf = (source: string) => number;
type Cuts = readonly Cut[];

/** 영상의 시각으로 시작하는 때 */
export function startOf(e: Pick<EditPlan, "cuts">, x: { start: number; tie?: string }): number {
  const n = x.tie ? e.cuts.findIndex((c) => c.id === x.tie) : -1;
  return onFrame((n < 0 ? 0 : cutStart(e, n)) + x.start);
}
const inside = (start: number, seconds: number, t: number) => t >= start - 1e-6 && t < start + seconds - 1e-6;

/** 시각 t 에 보일 화면 하나. 덮는 화면이 있으면 그것, 없으면 장면 */
export type Shown = Pick<Cut, "source" | "from" | "seconds" | "frame" | "motion" | "tone" | "dim"> & { index: number; local: number; over: string | null };
export function shownAt(e: EditPlan, t: number): Shown | null {
  const { index, local } = cutAt(e, t);
  const cut = e.cuts[index];
  if (!cut) return null;
  const over = e.overs?.findLast((o) => inside(startOf(e, o), o.seconds, t));
  if (!over) return { ...cut, index, local, over: null };
  return { source: over.source, from: over.from, seconds: over.seconds, frame: over.frame, motion: "none", tone: over.tone, index, local: Math.max(0, t - startOf(e, over)), over: over.id };
}

/** 자막 하나와 그 자리. line 이 있으면 시각에 고정한 자막, 없으면 장면 cut 의 n 번째 */
export type Caption = { text: CutText | Line; start: number; end: number; line: string | null; cut: string; n: number };
export function captionsOf(e: EditPlan): Caption[] {
  const all = e.cuts.flatMap((c, i): Caption[] => {
    const at = cutStart(e, i);
    return c.texts.map((x, n) => ({ text: x, start: onFrame(at + x.from), end: onFrame(at + Math.min(c.seconds, x.to ?? c.seconds)), line: null, cut: c.id, n }));
  });
  return [...all, ...(e.lines ?? []).map((x): Caption => ({ text: x, start: x.start, end: onFrame(x.start + x.seconds), line: x.id, cut: "", n: -1 }))];
}
export const wordsOf = (e: EditPlan): string[] => captionsOf(e).map((c) => c.text.text);

const put = <T extends { id: string }>(all: readonly T[] | undefined, id: string, part: Partial<T>): T[] => (all ?? []).map((x) => (x.id === id ? { ...x, ...part } : x));
export const setLine = (e: EditPlan, id: string, part: Partial<Line>): EditPlan => ({ ...e, lines: put(e.lines, id, part) });
export const setOver = (e: EditPlan, id: string, part: Partial<Over>): EditPlan => ({ ...e, overs: put(e.overs, id, part) });
export const setSound = (e: EditPlan, id: string, part: Partial<Sound>): EditPlan => ({ ...e, sounds: put(e.sounds, id, part) });
const setCut = (e: EditPlan, id: string, part: Partial<Cut>): EditPlan => ({ ...e, cuts: put(e.cuts, id, part) });
export const dropItem = (e: EditPlan, id: string): EditPlan => ({ ...e, lines: e.lines?.filter((x) => x.id !== id), overs: e.overs?.filter((x) => x.id !== id), sounds: e.sounds?.filter((x) => x.id !== id) });

/** 자막을 새 자리로. 장면 안에 다 들어가면 연결을 유지하고, 장면 밖으로 나가면 시각에 고정한 자막이 된다 */
export function placeCaption(e: EditPlan, c: Caption, start: number, end: number, id: string): EditPlan {
  const [from, to] = [Math.max(0, onFrame(start)), onFrame(end)];
  const seconds = Math.max(1 / 30, onFrame(to - from));
  if (c.line) return setLine(e, c.line, { start: from, seconds });
  const i = e.cuts.findIndex((x) => x.id === c.cut);
  const cut = e.cuts[i];
  const at = cutStart(e, i);
  if (from >= at - 1e-6 && from + seconds <= at + cut.seconds + 1e-6) {
    const local = onFrame(from - at);
    return setCut(e, cut.id, { texts: cut.texts.map((x, n) => (n === c.n ? { ...x, from: local, to: local + seconds >= cut.seconds - 1e-6 ? null : onFrame(local + seconds) } : x)) });
  }
  return freeCaption(e, c, id, from, seconds);
}
/** 장면에 연결한 자막 → 시각에 고정 */
export function freeCaption(e: EditPlan, c: Caption, id: string, start = c.start, seconds = onFrame(c.end - c.start)): EditPlan {
  const cut = e.cuts.find((x) => x.id === c.cut);
  if (!cut) return e;
  const { text, fact, size, font, place, look, ink } = cut.texts[c.n];
  const line: Line = { id, text, ...(fact ? { fact } : {}), size, ...(font ? { font } : {}), place, look, ink, start, seconds };
  return { ...setCut(e, cut.id, { texts: cut.texts.filter((_, n) => n !== c.n) }), lines: [...(e.lines ?? []), line] };
}
/** 시각에 고정한 자막 → 시작하는 장면에 연결. 장면보다 길면 장면 끝까지만 */
export function tieCaption(e: EditPlan, id: string): EditPlan {
  const line = e.lines?.find((x) => x.id === id);
  const at = line && cutAt(e, line.start);
  const cut = at && e.cuts[at.index];
  if (!line || !cut) return e;
  const { text, fact, size, font, place, look, ink } = line;
  const from = onFrame(at.local);
  const x: CutText = { text, ...(fact ? { fact } : {}), size, ...(font ? { font } : {}), place, look, ink, from, to: from + line.seconds >= cut.seconds - 1e-6 ? null : onFrame(from + line.seconds) };
  return { ...setCut(e, cut.id, { texts: [...cut.texts, x] }), lines: e.lines?.filter((o) => o.id !== id) };
}
/** 덮는 화면 · 소리를 시작하는 장면에 연결하거나 시각에 고정한다. 보이는 자리는 그대로 */
export function retie<T extends Over | Sound>(e: EditPlan, x: T, tied: boolean): Pick<T, "start" | "tie"> {
  const start = startOf(e, x);
  const at = cutAt(e, start);
  return tied && e.cuts[at.index] ? { start: onFrame(at.local), tie: e.cuts[at.index].id } : { start, tie: undefined };
}

/** 원본에서 쓸 수 있는 가장 긴 길이. 마지막 화면이 남아 있는 장면은 그대로 둔다 */
const maxSeconds = (c: Pick<Cut, "from" | "seconds">, length: number) => (length ? Math.max(c.seconds, length - c.from, MIN_SECONDS) : Math.max(c.seconds, STILL_MAX));

export type Side = "start" | "end";
/** push = 뒤 장면이 밀리거나 당겨짐, keep = 옆 장면이 그만큼 줄거나 늘어 전체 길이가 그대로 */
export type Fit = "push" | "keep";
type Trimmed = { edit: EditPlan; /** 원한 만큼 되지 않은 까닭 */ short: string | null };
type Limit = { by: number; why: string };
const most = (limits: readonly Limit[]): Limit => limits.reduce((a, b) => (b.by < a.by ? b : a));

/** 장면 한쪽 끝을 by 초 옮긴다 (오른쪽이 +). 한계에 닿으면 거기까지만 하고 까닭을 같이 준다 */
export function trimCut(e: EditPlan, id: string, side: Side, wanted: number, fit: Fit, lengthOf: LengthOf): Trimmed {
  const n = e.cuts.findIndex((c) => c.id === id);
  const cut = e.cuts[n];
  if (!cut) return { edit: e, short: null };
  const by = onFrame(wanted);
  const name = (i: number) => `장면 ${i + 1}`;
  const long = lengthOf(cut.source);
  if (fit === "push") {
    if (side === "end") {
      const limit: Limit = by < 0 ? { by: cut.seconds - MIN_SECONDS, why: `${name(n)} 최소 길이 ${MIN_SECONDS}초` } : { by: maxSeconds(cut, long) - cut.seconds, why: long ? `${name(n)} 원본 끝까지 사용` : `사진 최대 길이 ${STILL_MAX}초` };
      const d = Math.sign(by) * floorFrame(Math.min(Math.abs(by), limit.by));
      return { edit: resize(e, n, 0, d, long), short: Math.abs(d) < Math.abs(by) - 1e-6 ? limit.why : null };
    }
    // 왼쪽 끝: 원본에서 시작하는 자리가 옮겨지고 길이가 바뀐다 (사진은 길이만)
    const limit: Limit = by > 0 ? { by: cut.seconds - MIN_SECONDS, why: `${name(n)} 최소 길이 ${MIN_SECONDS}초` } : long ? { by: cut.from, why: `${name(n)} 원본 처음부터 사용` } : { by: STILL_MAX - cut.seconds, why: `사진 최대 길이 ${STILL_MAX}초` };
    const d = Math.sign(by) * floorFrame(Math.min(Math.abs(by), Math.max(0, limit.by)));
    return { edit: resize(e, n, d, -d, long), short: Math.abs(d) < Math.abs(by) - 1e-6 ? limit.why : null };
  }
  // 전체 길이 유지: 맞닿은 두 장면의 경계만 옮긴다
  const [a, b] = side === "end" ? [n, n + 1] : [n - 1, n];
  const [x, y] = [e.cuts[a], e.cuts[b]];
  if (!x || !y) return { edit: e, short: x ? "마지막 장면, 길이를 채울 뒤 장면 없음" : "첫 장면, 길이를 채울 앞 장면 없음" };
  const [lx, ly] = [lengthOf(x.source), lengthOf(y.source)];
  const limit =
    by > 0
      ? most([{ by: maxSeconds(x, lx) - x.seconds, why: lx ? `${name(a)} 원본 끝까지 사용` : `사진 최대 길이 ${STILL_MAX}초` }, { by: y.seconds - MIN_SECONDS, why: `${name(b)} 최소 길이 ${MIN_SECONDS}초` }])
      : most([{ by: x.seconds - MIN_SECONDS, why: `${name(a)} 최소 길이 ${MIN_SECONDS}초` }, ly ? { by: y.from, why: `${name(b)} 원본 처음부터 사용` } : { by: STILL_MAX - y.seconds, why: `사진 최대 길이 ${STILL_MAX}초` }]);
  const d = Math.sign(by) * floorFrame(Math.min(Math.abs(by), Math.max(0, limit.by)));
  return { edit: resize(resize(e, a, 0, d, lx), b, d, -d, ly), short: Math.abs(d) < Math.abs(by) - 1e-6 ? limit.why : null };
}
const floorFrame = (n: number) => Math.floor(n * 30 + 1e-6) / 30;

/** 장면의 시작을 원본에서 head 초 옮기고 길이를 by 초 바꾼다. 장면에 연결한 것은 같은 화면 위에 남는다 */
function resize(e: EditPlan, n: number, head: number, by: number, length: number): EditPlan {
  const cut = e.cuts[n];
  const seconds = onFrame(cut.seconds + by);
  const next: Cut = { ...cut, from: length ? onFrame(cut.from + head) : cut.from, seconds };
  const follow = <T extends Over | Sound>(all: T[] | undefined) =>
    all?.map((x) => {
      if (x.tie !== cut.id) return x;
      if ("own" in x && x.own) return { ...x, start: 0, from: onFrame(Math.max(0, x.from + head)), seconds };
      return head ? { ...x, start: onFrame(x.start - head) } : x;
    });
  return { ...e, cuts: e.cuts.map((c, i) => (i === n ? next : c)), overs: follow(e.overs), sounds: follow(e.sounds) };
}

/** 시각 t 에서 장면을 둘로. 자막과 연결한 것은 나뉜 자리에 맞춰 나눠 갖는다. 끝에 너무 가까우면 null */
export function splitCut(e: EditPlan, t: number, video: (source: string) => boolean, newId: () => string): EditPlan | null {
  const at = cutAt(e, t);
  const c = e.cuts[at.index];
  const left = onFrame(at.local);
  if (!c || e.cuts.length >= MAX_CUTS || left < MIN_SECONDS - 1e-6 || c.seconds - left < MIN_SECONDS - 1e-6) return null;
  const first: Cut = { ...c, seconds: left, texts: c.texts.filter((x) => x.from < left).map((x) => ({ ...x, to: x.to !== null && x.to < left ? x.to : null })) };
  const second: Cut = {
    ...c,
    id: newId(),
    from: video(c.source) ? onFrame(c.from + left) : 0,
    seconds: onFrame(c.seconds - left),
    texts: c.texts.filter((x) => (x.to ?? c.seconds) > left).map((x) => ({ ...x, from: Math.max(0, onFrame(x.from - left)), to: x.to === null ? null : onFrame(x.to - left) })),
  };
  const share = <T extends Over | Sound>(all: T[] | undefined) =>
    all?.flatMap((x): T[] => {
      if (x.tie !== c.id) return [x];
      if ("own" in x && x.own) return [{ ...x, seconds: left }, { ...x, id: newId(), tie: second.id, from: onFrame(x.from + left), seconds: second.seconds }];
      return [x.start >= left - 1e-6 ? { ...x, tie: second.id, start: onFrame(x.start - left) } : x];
    });
  return { ...e, cuts: [...e.cuts.slice(0, at.index), first, second, ...e.cuts.slice(at.index + 1)], overs: share(e.overs), sounds: share(e.sounds) };
}
/** 장면을 뺀다. 그 장면에 연결한 것은 같이 빠지고 시각에 고정한 것은 남는다 */
export const dropCut = (e: EditPlan, id: string): EditPlan => ({ ...e, cuts: e.cuts.filter((c) => c.id !== id), overs: e.overs?.filter((x) => x.tie !== id), sounds: e.sounds?.filter((x) => x.tie !== id) });

/** from 자리의 컷을 to 자리 앞으로 (to = 0..길이) */
export function moveCut(cuts: Cuts, from: number, to: number): Cut[] {
  const next = [...cuts];
  const [one] = next.splice(from, 1);
  next.splice(to > from ? to - 1 : to, 0, one);
  return next;
}

/**
 * 장면에 넣을 다른 화면. sound: keep = 지금 나는 소리를 그대로 (원본이 바뀌어도 목소리가 이어진다), new = 새 원본의 소리.
 * fit: hold = 길이 유지, 모자라면 마지막 화면을 멈춰 둠 · push/keep = 원본이 있는 만큼으로 줄임
 */
export type Shot = { source: string; from: number; frame: Frame; reason: string; sound: "keep" | "new"; fit: "hold" | Fit; tone?: Tone };
/** 이 화면으로 장면 길이를 채우려면 모자라는 초 */
export const lackOf = (shot: Pick<Shot, "source" | "from">, seconds: number, lengthOf: LengthOf) => {
  const length = lengthOf(shot.source);
  return length ? Math.max(0, -floorFrame(-(shot.from + seconds - length))) : 0;
};
export function swapShot(e: EditPlan, id: string, shot: Shot, lengthOf: LengthOf, hasSound: (source: string) => boolean, newId: string): Trimmed {
  const cut = e.cuts.find((c) => c.id === id);
  if (!cut) return { edit: e, short: null };
  const loud = cut.volume > 0 && hasSound(cut.source);
  const own = e.sounds?.some((s) => s.own && s.tie === id);
  const sounds = shot.sound === "new" ? e.sounds?.filter((s) => !(s.own && s.tie === id)) : loud ? [...(e.sounds ?? []), { id: newId, source: cut.source, from: cut.from, start: 0, seconds: cut.seconds, volume: cut.volume, tie: id, own: true }] : e.sounds;
  const volume = shot.sound === "new" ? (hasSound(shot.source) ? cut.volume || 1 : 0) : 0;
  const next: EditPlan = { ...setCut(e, id, { source: shot.source, from: shot.from, frame: shot.frame, reason: shot.reason, volume: shot.source === cut.source && !own && shot.sound === "keep" && !loud ? cut.volume : volume, again: undefined, tone: shot.tone }), ...(sounds ? { sounds } : {}) };
  const lack = lackOf(shot, cut.seconds, lengthOf);
  return shot.fit === "hold" || !lack ? { edit: next, short: null } : trimCut(next, id, "end", -lack, shot.fit, lengthOf);
}
/** 장면의 촬영 소리를 화면에서 떼어 소리 줄로 옮긴다. 들리는 것은 그대로 */
export function detachSound(e: EditPlan, id: string, newId: string): EditPlan {
  const n = e.cuts.findIndex((c) => c.id === id);
  const cut = e.cuts[n];
  if (!cut || cut.volume <= 0) return e;
  return { ...setCut(e, id, { volume: 0 }), sounds: [...(e.sounds ?? []), { id: newId, source: cut.source, from: cut.from, start: cutStart(e, n), seconds: cut.seconds, volume: cut.volume }] };
}

/** 덮는 화면 · 소리의 한쪽 끝이나 전체를 옮긴다. start · end 는 영상의 시각 */
export function placeItem<T extends Over | Sound>(e: EditPlan, x: T, start: number, end: number, side: Side | "all", lengthOf: LengthOf): Partial<T> {
  const base = startOf(e, x) - x.start;
  const length = lengthOf(x.source);
  if (side === "all") return { start: onFrame(Math.max(0, start) - base), own: undefined } as unknown as Partial<T>;
  const now = startOf(e, x);
  if (side === "end") return { seconds: onFrame(Math.max(2 / 30, Math.min(length ? Math.max(x.seconds, length - x.from) : Infinity, end - now))), own: undefined } as unknown as Partial<T>;
  const by = onFrame(Math.min(x.seconds - 2 / 30, Math.max(-now, length ? -x.from : -Infinity, start - now)));
  return { start: onFrame(x.start + by), seconds: onFrame(x.seconds - by), ...(length ? { from: onFrame(x.from + by) } : {}), own: undefined } as unknown as Partial<T>;
}

const ms = (n: number) => Math.round(n * 1000);
/** 한 줄에서 보이고 들리는 것과 그 시각 */
function laneOf(e: EditPlan, lane: Lane, hasSound: (source: string) => boolean): string {
  if (lane === "film") return JSON.stringify(e.cuts.map((c) => [c.id, c.source, ms(c.from), ms(c.seconds), c.frame, c.motion, c.tone, c.dim]));
  if (lane === "text") return JSON.stringify(captionsOf(e).map((c) => [ms(c.start), ms(c.end), { ...c.text, id: 0, from: 0, to: 0, start: 0, seconds: 0 }]).sort((a, b) => Number(a[0]) - Number(b[0])));
  if (lane === "over") return JSON.stringify((e.overs ?? []).map((x) => [x.id, x.source, ms(x.from), ms(startOf(e, x)), ms(x.seconds), x.frame, x.tone]));
  if (lane === "sound") return JSON.stringify(heardIn(e).filter((h) => hasSound(h.source)).map((h) => [h.source, ms(h.start), ms(h.from), ms(h.seconds), h.volume]).sort((a, b) => Number(a[1]) - Number(b[1]) || String(a[0]).localeCompare(String(b[0]))));
  return "";
}
/** 고친 결과가 건드리는 잠근 줄 (없으면 null) */
export const blockedBy = (before: EditPlan, after: EditPlan, hasSound: (source: string) => boolean = () => true): Lane | null => (before.locks ?? []).find((lane) => laneOf(before, lane, hasSound) !== laneOf(after, lane, hasSound)) ?? null;

export type Heard = { source: string; start: number; from: number; seconds: number; volume: number; /** 장면의 촬영 소리면 그 번호 */ cut: number | null };
/** 장면의 촬영 소리와 소리 줄의 소리 (크기 0 은 뺀다) */
export function heardIn(e: EditPlan): Heard[] {
  const cuts = e.cuts.flatMap((c, cut): Heard[] => (c.volume > 0 ? [{ source: c.source, start: cutStart(e, cut), from: c.from, seconds: c.seconds, volume: c.volume, cut }] : []));
  return [...cuts, ...(e.sounds ?? []).flatMap((s): Heard[] => (s.volume > 0 ? [{ source: s.source, start: startOf(e, s), from: s.from, seconds: s.seconds, volume: s.volume, cut: null }] : []))];
}

/** 영상 끝을 넘어 잘리는 것 */
export function beyond(e: EditPlan): { lane: Lane; id: string; text: string }[] {
  const end = editSeconds(e) + 1e-6;
  const over = (x: { start: number; seconds: number; tie?: string }) => startOf(e, x) + x.seconds > end;
  return [...(e.lines ?? []).filter(over).map((x) => ({ lane: "text" as const, id: x.id, text: `자막 “${x.text}”` })), ...(e.overs ?? []).filter(over).map((x) => ({ lane: "over" as const, id: x.id, text: LANES.over })), ...(e.sounds ?? []).filter(over).map((x) => ({ lane: "sound" as const, id: x.id, text: x.name ?? LANES.sound }))].map((x) => ({ ...x, text: `영상 끝(${sec(editSeconds(e))}초)을 넘는 ${x.text}` }));
}
