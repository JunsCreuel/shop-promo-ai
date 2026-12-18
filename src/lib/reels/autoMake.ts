import { factsOf, forVideo, type Brief } from "./brief";
import type { EditPlan } from "./edit";
import type { Habit } from "./habit";
import { fitLength } from "./length";
import { applySeen, type Seen } from "./look";
import { planEdits, recommend, snapToBeats } from "./planEdits";
import type { Reference } from "./reference";
import type { Source } from "./source";

/** [자동으로 만들기]에서 분석할 자료: 분석을 받지 않았고 담당자가 설명을 적지도 않은 것 */
export const needsLook = (s: Pick<Source, "looked" | "shows">) => !s.looked && !s.shows.trim();

/** 자막에 쓸 사실이 있는지 (상품명이나 가격) */
export const canCaption = (b: Brief) => Boolean(factsOf(forVideo(b)).product || factsOf(forVideo(b)).price);

/** 분석 결과를 그 자료에만 적고 분석한 때를 남긴다 */
export const withSeen = (all: readonly Source[], seen: readonly Seen[], at: string): Source[] =>
  all.map((s) => {
    const o = seen.find((x) => x.id === s.id);
    return o ? { ...applySeen(s, o), looked: at } : s;
  });

export type AutoInput = { brief: Brief; sources: readonly Source[]; refs?: readonly Reference[]; habit?: Habit; focus?: string; beats?: readonly number[]; /** 목표 길이 (초). 없으면 추천 길이 */ seconds?: number };
/** 편집안 두 개와 그중 추천안. 자막에 쓸 사실이 없거나 쓸 자료가 없으면 편집안 없이 null */
export function autoEdit({ brief, sources, refs = [], habit, focus = "", beats, seconds }: AutoInput): { plans: EditPlan[]; edit: EditPlan | null } {
  const using = sources.filter((s) => !s.off);
  if (!using.length || !canCaption(brief)) return { plans: [], edit: null };
  const made = planEdits({ brief, sources: using, refs, habit, focus });
  const sized = seconds ? made.plans.map((e) => sizeTo(e, seconds, using)) : made.plans;
  const plans = beats?.length ? sized.map((e) => snapToBeats(e, beats)) : sized;
  const best = recommend({ ...made, plans });
  return { plans, edit: plans.find((p) => p.id === best) ?? plans[0] ?? null };
}

/** 목표 길이에 맞추고, 맞추지 못했으면 편집 메모에 남긴다 */
function sizeTo(e: EditPlan, seconds: number, sources: readonly Source[]): EditPlan {
  const { edit, short, long } = fitLength(e, seconds, sources);
  const got = Math.round(edit.cuts.reduce((n, c) => n + c.seconds, 0) * 10) / 10;
  const note = short ? `원본 부족 · ${got}초 (목표 ${seconds}초)` : long ? `자막 읽는 시간 · ${got}초 (목표 ${seconds}초)` : "";
  return note ? { ...edit, notes: [...edit.notes, note] } : edit;
}
