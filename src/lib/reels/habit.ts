import type { EditPlan } from "./edit";
import { ROLES, type Role } from "./source";

/** 가게마다 남기는 의견. 그 가게의 다음 편집안에만 반영한다 */
export const WISHES = { priceLonger: "가격을 더 오래", endLonger: "마지막을 더 오래", leadShorter: "첫 장면을 더 짧게", lessText: "자막을 더 적게" } as const;
export type Wish = keyof typeof WISHES;
export type Habit = { shop: string; log: { at: string; plan: string; wishes: Wish[]; note: string }[] };
export const emptyHabit = (shop: string): Habit => ({ shop, log: [] });

/** 같은 의견이 쌓이면 0.6초씩, 세 번까지 */
export const wishCount = (h: Habit, w: Wish) => Math.min(3, h.log.filter((l) => l.wishes.includes(w)).length);
export const STEP = 0.6;

/** 이 가게의 지난 영상 하나를 견줄 만큼만 줄인 것 */
export type Shape = { name: string; roles: Role[]; ending: string };
export const shapeOf = (name: string, e: EditPlan, roleOf: (id: string) => Role | undefined): Shape => {
  const roles = e.cuts.flatMap((c) => roleOf(c.source) ?? []).filter((r, i, all) => r !== all[i - 1]);
  const last = e.cuts[e.cuts.length - 1];
  return { name, roles, ending: last ? `${roleOf(last.source) ?? ""}:${last.texts.length}` : "" };
};

/** 최근 영상과 겹치는 점 (담당자에게 보인다) */
export function repeats(now: Shape, recent: readonly Shape[]): string[] {
  return recent.flatMap((r) => {
    const same = [now.roles[0] && now.roles[0] === r.roles[0] && `첫 컷(${ROLES[now.roles[0]]})`, now.roles.length > 1 && now.roles.join() === r.roles.join() && "이야기 순서", now.ending !== "" && now.ending === r.ending && "마무리"].filter(Boolean);
    return same.length ? [`"${r.name}"과 같은 ${same.join(" · ")}`] : [];
  });
}
