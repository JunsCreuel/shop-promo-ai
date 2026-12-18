import type { Role, Source } from "./source";

/** 강조할 부분에 적은 말에서 장면 종류를 알 수 있는 낱말 */
const HINTS: readonly [RegExp, Role][] = [
  [/안쪽|속살|속까지|단면|내부|가르|갈라|반으로|벌려|벌리/, "inside"],
  [/전체|완성|한눈/, "whole"],
  [/과정|만드는|손으로|올리는|자르는|시술하는/, "action"],
  [/가까이|질감|디테일|클로즈업/, "detail"],
  [/매장|공간|인테리어|분위기/, "place"],
  [/가격표|메뉴판|안내판/, "sign"],
];
const SKIP = /^(꼭|더|잘|좀|많이|크게|보여|보이게|보이도록|주세요|주실|넣어|강조|부분|장면|사진|영상|나오게|해서|해)$/;
/** 조사를 뗀 낱말 */
const wordsOf = (text: string) =>
  text
    .split(/[\s,.·!?~]+/)
    .map((w) => w.replace(/(에서|까지|으로|이랑|하고|도|를|을|이|가|은|는|만|의|과|와|로)$/, ""))
    .filter((w) => w.length >= 2 && !SKIP.test(w));

type Seen = Pick<Source, "role" | "name" | "shows" | "ask" | "say"> & { label?: string };
/** 강조할 부분에 맞는 자료 하나. 다른 자료와 구분되는 말이 없으면 null */
export function focusOf<S extends Seen>(focus: string, sources: readonly S[]): S | null {
  if (!focus.trim()) return null;
  const words = wordsOf(focus);
  const roles = HINTS.filter(([re]) => re.test(focus)).map(([, role]) => role);
  const textOf = (s: S) => [s.label, s.shows, s.ask, s.say, s.name].join(" ");
  const score = (s: S) => {
    const said = words.reduce((n, w) => n + (textOf(s).includes(w) ? 1 / sources.filter((x) => textOf(x).includes(w)).length : 0), 0);
    return said + (roles.includes(s.role) ? 3 : 0);
  };
  const ranked = sources.map((s) => ({ s, n: score(s) })).sort((a, b) => b.n - a.n);
  const [first, second] = ranked;
  return first && first.n > 0 && (!second || first.n > second.n + 0.01) ? first.s : null;
}
