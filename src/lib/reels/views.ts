import { cutStart, round1, type Cut, type EditPlan } from "./edit";
import { ROLES, type Source } from "./source";

/**
 * 긴 영상 한 편 = 서로 다른 장면 여럿. 동작이 바뀌는 때마다 하나로 떼어 편집안이 따로 고르게 한다.
 * from ~ to = 이 장면으로 쓸 수 있는 원본 구간 (사진은 0 ~ 0)
 */
export type View = Source & { from: number; to: number; label: string };

/** 동작이 시작하기 조금 앞에서부터 */
const LEAD = 0.8;
/** 이보다 가까운 순간은 한 장면으로 본다 */
const APART = 2.5;

export function viewsOf(s: Source): View[] {
  const name = s.shows || s.name;
  if (s.kind === "photo") return [{ ...s, from: 0, to: 0, label: name }];
  const turns: Source["moments"] = [];
  for (const m of s.moments.filter((x) => x.kind !== "sound").sort((a, b) => a.at - b.at)) {
    const last = turns[turns.length - 1];
    if (!last || m.at - last.at >= APART) turns.push(m);
    // 가까이 붙은 둘 가운데 핵심이 드러나는 쪽 · 설명을 적은 쪽을 남긴다
    else if (last.kind !== "reveal" && (m.kind === "reveal" || (m.note && !last.note))) turns[turns.length - 1] = m;
  }
  if (turns.length < 2) return [{ ...s, from: 0, to: s.length, label: turns[0]?.note || name }];
  const heart = turns.find((m) => m.kind === "reveal") ?? null;
  return turns.map((m, i) => {
    const next = turns[i + 1];
    const mine = !heart || m === heart;
    return {
      ...s,
      // 궁금한 점과 답은 핵심이 드러나는 장면의 것
      ...(mine ? {} : { ask: "", say: "" }),
      role: m.role ?? (m === heart ? s.role : "action"),
      moments: [m, ...s.moments.filter((x) => x.kind === "sound")],
      from: i ? round1(Math.max(0, m.at - LEAD)) : 0,
      to: next ? round1(Math.max(m.at, next.at - LEAD)) : s.length,
      label: m.note || (m === heart ? name : `${ROLES[m.role ?? "action"]} ${round1(m.at)}초`),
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

/** used = 이 화면을 이미 쓰는 다른 컷 (없으면 null) */
export type Swap = { key: string; source: string; from: number; seconds: number; label: string; used: number | null };
/** 이 컷 자리에 넣어 볼 수 있는 장면들. 길이는 그대로 두고, 다른 컷이 쓰는 장면은 그 번호를 붙여 뒤에 둔다 */
export function swapsFor(e: Pick<EditPlan, "cuts">, index: number, sources: readonly Source[]): Swap[] {
  const cut = e.cuts[index];
  if (!cut) return [];
  const all = sources.filter((s) => !s.off).flatMap(viewsOf).flatMap((v): Swap[] => {
    const turn = v.moments.find((m) => m.kind !== "sound")?.at ?? v.from;
    const from = v.kind === "photo" ? 0 : round1(Math.max(0, Math.min(Math.max(v.from, turn - LEAD), v.length - cut.seconds)));
    const span = { source: v.id, from, seconds: cut.seconds };
    const shows = (c: Cut) => c.source === v.id && (v.kind === "photo" || lap(c, span, v.length) > 0.3);
    const used = e.cuts.findIndex((c, i) => i !== index && shows(c));
    const short = v.kind === "video" && v.length - from < Math.min(cut.seconds, 0.5);
    return shows(cut) || short ? [] : [{ key: `${v.id}@${from}`, ...span, label: v.label, used: used < 0 ? null : used }];
  });
  return [...all.filter((s) => s.used === null), ...all.filter((s) => s.used !== null)];
}

/** 원본 한 편에서 쓰고 있는 구간들 (띠에 칠한다) */
export const usedIn = (e: Pick<EditPlan, "cuts">, source: string, length: number): { index: number; from: number; to: number; at: number }[] =>
  e.cuts.flatMap((c, index) => (c.source === source ? [{ index, from: Math.min(c.from, length), to: round1(Math.min(length, c.from + c.seconds)), at: cutStart(e, index) }] : []));
