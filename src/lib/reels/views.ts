import { ceil1, cutStart, floor1, round1, type Cut, type EditPlan } from "./edit";
import { ROLES, seenAt, type Grid, type Look, type Source } from "./source";

/**
 * 긴 영상 한 편 = 서로 다른 장면 여럿. 동작이 바뀌는 때마다 하나로 떼어 편집안이 따로 고르게 한다.
 * from ~ to = 이 장면으로 쓸 수 있는 원본 구간 (사진은 0 ~ 0). 이어 붙인 영상은 화면이 바뀌는 곳을 넘지 않는다.
 */
export type View = Source & { from: number; to: number; label: string; look?: Look };

/** 동작이 시작하기 조금 앞에서부터 */
export const LEAD = 0.8;
/** 이보다 가까운 순간은 한 장면으로 본다 */
const APART = 2.5;
const LEAST = 0.5;

/** 끊기지 않고 이어지는 구간들 */
export function shotsOf(s: Pick<Source, "length" | "cuts">): [number, number][] {
  const edges = [0, ...(s.cuts ?? []).filter((c) => c > 0 && c < s.length), s.length];
  return edges.slice(1).map((to, i): [number, number] => [ceil1(edges[i]), i === edges.length - 2 ? to : floor1(to)]);
}
const blankAt = (s: Pick<Source, "blank">, [from, to]: readonly [number, number]) => (s.blank ?? []).some(([a, b]) => a <= from + 0.2 && b >= to - 0.2);

export function viewsOf(s: Source): View[] {
  const name = s.shows || s.name;
  if (s.kind === "photo") return [{ ...s, from: 0, to: 0, label: name }];
  const all = s.moments.filter((x) => x.kind !== "sound").sort((a, b) => a.at - b.at);
  const sounds = s.moments.filter((x) => x.kind === "sound");
  const shots = shotsOf(s).filter((x) => x[1] - x[0] >= LEAST && !blankAt(s, x));
  const marks = (shots.length ? shots : [[0, s.length] as [number, number]]).flatMap(([from, to]) => {
    const turns: Source["moments"] = [];
    for (const m of all.filter((x) => x.at >= from - 0.1 && x.at < to)) {
      const last = turns[turns.length - 1];
      if (!last || m.at - last.at >= APART) turns.push(m);
      // 가까이 붙은 둘 가운데 핵심이 드러나는 쪽 · 설명을 적은 쪽을 남긴다
      else if (last.kind !== "reveal" && (m.kind === "reveal" || (m.note && !last.note))) turns[turns.length - 1] = m;
    }
    return (turns.length ? turns : [null]).map((m, i, list) => {
      const next = list[i + 1];
      return { m, from: i && m ? round1(Math.max(from, m.at - LEAD)) : from, to: next ? round1(Math.max(m?.at ?? from, next.at - LEAD)) : to };
    });
  });
  const lookOf = (from: number, to: number) => s.looks?.find((l) => l.at >= from - 0.05 && l.at < to);
  if (marks.length < 2) return [{ ...seenAt(s, marks[0].from), from: marks[0].from, to: marks[0].to, label: marks[0].m?.note || name, look: lookOf(marks[0].from, marks[0].to) }];
  const heart = marks.find((x) => x.m?.kind === "reveal") ?? null;
  return marks.map((x) => {
    const { m, from, to } = x;
    const mine = !heart || x === heart;
    return {
      ...seenAt(s, from),
      // 궁금한 점과 답은 핵심이 드러나는 장면의 것
      ...(mine ? {} : { ask: "", say: "" }),
      role: m?.role ?? (x === heart ? s.role : "action"),
      moments: [...(m ? [m] : []), ...sounds],
      from,
      to,
      look: lookOf(from, to),
      label: m?.note || (x === heart ? name : `${ROLES[m?.role ?? "action"]} ${round1(m?.at ?? from)}초`),
    };
  });
}

type Span = Pick<Cut, "source" | "from" | "seconds">;
const lap = (a: Span, b: Span, length: number) => Math.min(a.from + a.seconds, b.from + b.seconds, length) - Math.max(a.from, b.from);
/** 같은 화면을 이어 가는 컷 (가격은 두고 글만 바뀌는 자리) */
const goesOn = (a: Cut, b: Cut, length: number) => a.source === b.source && (length === 0 || Math.abs(Math.min(length, a.from + a.seconds) - b.from) < 0.15);

export type Repeat = { index: number; of: number };
/** 앞에서 이미 보여 준 화면을 다시 쓰는 컷 */
export function repeatsIn(e: Pick<EditPlan, "cuts">, lengthOf: (id: string) => number): Repeat[] {
  const out: Repeat[] = [];
  e.cuts.forEach((c, i) => {
    if (c.again) return;
    const length = lengthOf(c.source);
    if (i && goesOn(e.cuts[i - 1], c, length)) return;
    const of = e.cuts.slice(0, i).findIndex((p) => p.source === c.source && (length === 0 || lap(p, c, length) > 0.3));
    if (of >= 0) out.push({ index: i, of });
  });
  return out;
}

/** 같은 사진 · 같은 화면이 끊기지 않고 이어지는 가장 긴 시간 (움직이는 영상은 세지 않는다) */
export function longestStill(e: Pick<EditPlan, "cuts">, isStill: (id: string) => boolean): number {
  let [most, run] = [0, 0];
  e.cuts.forEach((c, i) => {
    run = isStill(c.source) ? c.seconds + (e.cuts[i - 1]?.source === c.source ? run : 0) : 0;
    most = Math.max(most, run);
  });
  return round1(most);
}

/** 밝기 그림을 같은 크기로 줄여 평균을 뺀다 (노출이 달라도 구도가 같으면 닮은 것으로) */
export function printOf(g: Grid): number[] {
  const [cols, rows] = [6, 10];
  const out: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push(g.luma[Math.floor(((r + 0.5) / rows) * g.rows) * g.cols + Math.floor(((c + 0.5) / cols) * g.cols)] ?? 0);
  return out;
}
/** 서로 다른 파일인데 구도와 밝기 짜임이 거의 같은지 */
export function alike(a: readonly number[], b: readonly number[]): boolean {
  if (a.length < 20 || a.length !== b.length) return false;
  const mean = (v: readonly number[]) => v.reduce((x, y) => x + y, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  let [ab, aa, bb] = [0, 0, 0];
  a.forEach((v, i) => {
    ab += (v - ma) * (b[i] - mb);
    aa += (v - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  });
  return aa > 1 && bb > 1 && ab / Math.sqrt(aa * bb) > 0.93;
}
const printAt = (v: View): readonly number[] => (v.kind === "photo" ? printOf(v.grid) : (v.look?.print ?? []));
const viewAt = (views: readonly View[], c: Pick<Cut, "source" | "from">) => views.find((v) => v.id === c.source && (v.kind === "photo" || (c.from >= v.from - 0.15 && c.from < v.to)));

/** 고르기 전에 알아야 할 것 (잰 값에서만) */
export function flawsOf(v: Pick<View, "look">): string[] {
  const l = v.look;
  return l ? [l.sharp < 0.35 && "흐림", l.shake > 0.5 && "흔들림", l.light < 0.2 ? "어두움" : l.light > 0.9 && "너무 밝음"].filter((x): x is string => Boolean(x)) : [];
}

/** used = 이 화면을 이미 쓰는 다른 컷, like = 구도가 닮은 다른 파일의 컷, room = 이어지는 화면으로 쓸 수 있는 길이 */
export type Swap = { key: string; source: string; from: number; seconds: number; room: number; label: string; used: number | null; like: number | null; flaws: string[] };
/** 이 컷 자리에 넣어 볼 수 있는 장면들. 다른 컷이 쓰는 장면은 그 번호를 붙여 뒤에 둔다 */
export function swapsFor(e: Pick<EditPlan, "cuts">, index: number, sources: readonly Source[]): Swap[] {
  const cut = e.cuts[index];
  if (!cut) return [];
  const views = sources.flatMap(viewsOf);
  const all = views.filter((v) => !v.off).flatMap((v): Swap[] => {
    const photo = v.kind === "photo";
    const turn = v.moments.find((m) => m.kind !== "sound")?.at ?? v.from;
    const from = photo ? 0 : round1(Math.max(v.from, Math.min(Math.max(v.from, turn - LEAD), v.to - cut.seconds)));
    const room = photo ? Infinity : floor1(v.to - from);
    const span = { source: v.id, from, seconds: Math.min(cut.seconds, room) };
    const shows = (c: Cut) => c.source === v.id && (photo || lap(c, span, v.length) > 0.3);
    const used = e.cuts.findIndex((c, i) => i !== index && shows(c));
    const like = used >= 0 ? -1 : e.cuts.findIndex((c, i) => i !== index && c.source !== v.id && alike(printAt(v), printAt(viewAt(views, c) ?? v)) && viewAt(views, c) !== undefined);
    return shows(cut) || room < LEAST ? [] : [{ key: `${v.id}@${from}`, ...span, room, label: v.label, used: used < 0 ? null : used, like: like < 0 ? null : like, flaws: flawsOf(v) }];
  });
  const order = (s: Swap) => (s.used !== null ? 2 : s.like !== null || s.flaws.length ? 1 : 0);
  return [...all].sort((a, b) => order(a) - order(b));
}

/** 원본 한 편에서 쓰고 있는 구간들 (띠에 칠한다) */
export const usedIn = (e: Pick<EditPlan, "cuts">, source: string, length: number): { index: number; from: number; to: number; at: number }[] =>
  e.cuts.flatMap((c, index) => (c.source === source ? [{ index, from: Math.min(c.from, length), to: round1(Math.min(length, c.from + c.seconds)), at: cutStart(e, index) }] : []));
