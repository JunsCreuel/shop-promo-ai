import { floor1, round1, type Cut, type EditPlan } from "./edit";
import { readTime } from "./facts";
import type { Source } from "./source";

/** 고를 수 있는 영상 길이 (초). 없으면 추천 길이 */
export const LENGTHS = [10, 15, 30] as const;
/** 글이 없는 장면의 가장 짧은 길이 */
const LEAST = 0.8;
/** 사진 한 장을 보이는 가장 긴 시간 */
const PHOTO_MOST = 3;

const floorOf = (c: Cut) => {
  const said = c.texts.filter((x) => x.text.trim());
  return round1(Math.max(LEAST, said.length ? readTime(said) : LEAST));
};

/** 이 장면을 더 늘릴 수 있는 길이: 영상은 원본이 이어지는 만큼(같은 원본의 다음 장면 앞까지), 사진은 3초까지 */
function roomOf(c: Cut, all: readonly Cut[], sources: readonly Source[]): number {
  const s = sources.find((x) => x.id === c.source);
  if (!s) return 0;
  if (s.kind === "photo") return Math.max(0, round1(PHOTO_MOST - c.seconds));
  const end = c.from + c.seconds;
  const next = all.filter((o) => o !== c && o.source === c.source && o.from >= end - 0.05).map((o) => o.from);
  return Math.max(0, floor1(Math.min(s.length, ...next) - end));
}

export type Fitted = { edit: EditPlan; /** 원본이 모자라 목표보다 짧음 */ short: boolean; /** 글을 읽을 시간이 모자라 목표보다 김 */ long: boolean };

/**
 * 목표 길이에 맞춘다. 줄일 때는 글 읽는 시간 아래로 줄이지 않고,
 * 늘릴 때는 원본이 이어지는 만큼만 늘린다 (같은 장면을 되풀이하거나 멈춘 화면으로 채우지 않는다).
 * 시각에 고정한 자막이 있으면 건드리지 않는다.
 */
export function fitLength(e: EditPlan, target: number, sources: readonly Source[]): Fitted {
  const total = (cuts: readonly Cut[]) => round1(cuts.reduce((n, c) => n + c.seconds, 0));
  if (e.lines?.length || !e.cuts.length) return { edit: e, short: false, long: false };
  let cuts = e.cuts.map((c) => ({ ...c }));
  const now = total(cuts);
  if (now > target) {
    const slack = cuts.map((c) => Math.max(0, c.seconds - floorOf(c)));
    const all = slack.reduce((n, v) => n + v, 0);
    const over = now - target;
    const k = all > 0 ? Math.min(1, over / all) : 0;
    cuts = cuts.map((c, i) => ({ ...c, seconds: round1(c.seconds - slack[i] * k) }));
  } else if (now < target) {
    let need = round1(target - now);
    // 글 없는 영상 장면부터 늘린다 (움직임이 이어지는 곳)
    const order = cuts.map((c, i) => ({ c, i })).sort((a, b) => Number(a.c.texts.length > 0) - Number(b.c.texts.length > 0));
    for (const { i } of order) {
      if (need <= 0) break;
      const add = Math.min(need, roomOf(cuts[i], cuts, sources));
      if (add > 0) {
        cuts[i] = { ...cuts[i], seconds: round1(cuts[i].seconds + add) };
        need = round1(need - add);
      }
    }
  }
  const got = total(cuts);
  return { edit: { ...e, cuts }, short: got < target - 0.25, long: got > target + 0.25 };
}
