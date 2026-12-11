import { LOOK_INFO, MOODS, lookChoices, type CustomerLook, type MoodId } from "./fullEngine";
import type { IndustryId } from "./brief";
import type { Situation } from "./situations";

/**
 * 디자인 요청 (2026-12-04 대표 "디자인에 대해서 이런 디자인을 요청한다 했을 때 그게 출력이 되게끔"):
 * 사장님이 말한 색 · 배경 · 글씨 · 분위기 · 짜임을 사장님 말 그대로 들고 가 그림 지시문에 넣는다 (홍보물 문구에서는 뺀다).
 * 화면 · 서버가 같이 쓰는 순수 부분.
 */
export const WISH_MAX = 200;

const squash = (t: string) => t.replace(/\s+/g, " ").trim();
/** 가격 · 할인 · 날짜 · 시간 · 인원이 든 말은 홍보 내용이라 떼지 않는다 ("90년대 느낌"은 됨) */
const FACT = /\d[\d,.]*\s*(?:원|만|천|%|퍼센트|월|일|시|분|명|인|개|잔|주년)/;

const EDGE = /[\s.,!?~·]/;
/** 디자인 말 바로 뒤에 이어지는 느낌 말 ("… 금색 글씨로 고급스럽게") */
const TAIL = /^[ ,]*[가-힣]*(?:스럽게|하게|엽게|되게|적으로|느낌으로|톤으로)(?![가-힣])/;
/** 글 AI 가 짚은 디자인 말 중 정말 사장님 글에 있는 것만. 낱말 중간에서 잘렸으면 끝까지, 이어진 토막은 하나로 */
export function wishSpans(spans: readonly string[], text: string): string[] {
  const at: [number, number][] = [];
  for (const raw of spans) {
    const s = raw.trim();
    let from = s.length < 2 ? -1 : text.indexOf(s);
    if (from < 0) continue;
    let to = from + s.length;
    while (from > 0 && !EDGE.test(text[from - 1])) from--;
    while (to < text.length && !EDGE.test(text[to])) to++;
    to += TAIL.exec(text.slice(to))?.[0].length ?? 0;
    if (!FACT.test(text.slice(from, to))) at.push([from, to]);
  }
  const out: [number, number][] = [];
  for (const [from, to] of at.sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && /^[ ,]*$/.test(text.slice(last[1], from))) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out.map(([from, to]) => text.slice(from, to).slice(0, WISH_MAX));
}

/** 앞 요청에 새 요청을 더한다 (한 줄에 하나, 뒤에 말한 것이 이긴다). 넘치면 오래된 것부터 뺀다 */
export function addWish(old: string, add: string): string {
  const next = squash(add).slice(0, WISH_MAX);
  const list = old
    .split("\n")
    .map(squash)
    .filter((v) => v && v !== next);
  if (next) list.push(next);
  while (list.length > 1 && list.join("\n").length > WISH_MAX) list.shift();
  return list.join("\n");
}

/** 디자인 말만 남기고 붙는 말 ("… 로 해 주세요") — 뺀 뒤 이것만 남으면 홍보 내용이 없는 글 */
const ONLY_ASK =
  /^(?:으로|로|하게|느낌으로|느낌|스타일로|스타일|톤으로|디자인은?|디자인으로|배경은?|좀|그리고|근데|그냥|이렇게|이대로|바로|지금|이제|얼른|네|응|웅|아|해|만들어|그려|바꿔|부탁|주세요|줘요?|주실래요|줄래요?|해요|할게요|했으면|좋겠어요?|싶어요?|합니다|드려요|요|[\s.,!?~·]+)+$/;

/** 사장님 글에서 디자인 말을 뺀 나머지 (홍보 내용이 없으면 빈 글) */
export function withoutWish(text: string, spans: readonly string[]): string {
  let t = text;
  for (const s of spans) t = t.replace(s, " ");
  t = t
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,!?~])/g, "$1")
    .replace(/([.,])(?:\s*[.,])+/g, "$1")
    .split("\n")
    .map((l) => l.replace(/^[\s.,·/]+|[\s,·/]+$/g, ""))
    .filter(Boolean)
    .join("\n");
  return ONLY_ASK.test(t) ? "" : t;
}

/** 말 → 어울리는 디자인 (그 업종에서 고를 수 있는 것만 쓴다) */
const BY_WORD: readonly (readonly [RegExp, readonly CustomerLook[]])[] = [
  [/레트로|복고|빈티지|옛날|[789]0년대/, ["retro", "diner", "riso"]],
  [/콜라주/, ["popcollage", "now", "real"]],
  [/스크랩북|다이어리/, ["scrapbook"]],
  [/흑백/, ["mono"]],
  [/붓글씨|캘리|전통|한국적|한옥/, ["brushv"]],
  [/손글씨|메모/, ["annotate"]],
  [/잡지|매거진|화보/, ["studio", "serif"]],
  [/일러스트|그림체|판화/, ["riso"]],
  [/단색|색면/, ["block"]],
];
const BY_MOOD: readonly (readonly [RegExp, MoodId])[] = [
  [/고급|럭셔리|프리미엄|우아|세련|품격/, "luxe"],
  [/깔끔|심플|단순|미니멀|여백|모던/, "clean"],
  [/귀여|귀엽|아기자기|재미|재밌|발랄|통통|키치/, "fun"],
  [/강렬|눈에\s*띄|화려|임팩트|힙|강하게/, "bold"],
  [/따뜻|포근|감성|아늑|정겨/, "warm"],
];
/** 바탕을 밝게 해 달라는 말 (늘 어두운 디자인은 뺀다) */
const LIGHT =
  /(?:흰|하얀|하양|화이트|밝은|환한|크림|아이보리|파스텔)[^\n]{0,8}(?:배경|바탕|톤|색|느낌)|(?:배경|바탕)[^\n]{0,6}(?:희|하얗|밝|환하)/;
/** 사진이 아니라 그림으로 그려 달라는 말 (사진 먼저를 건너뛴다) */
export const wantsDrawing = (wish: string): boolean =>
  /일러스트|그림체|만화|수채화|판화|캐릭터|손그림|사진\s*(?:없이|말고|빼)/.test(wish);

/** 디자인 요청에 어울리는 디자인 (많이 맞는 것부터). 이름을 말했으면 그 디자인이 먼저 */
export function wishLooks(
  wish: string,
  industry: IndustryId | "",
  situation?: Pick<Situation, "hero">,
  size?: string,
): CustomerLook[] {
  if (!wish.trim()) return [];
  const choices = lookChoices(industry, situation, size);
  const named = choices.filter((l) =>
    wish.replace(/\s+/g, "").includes(LOOK_INFO[l].name.replace(/\s+/g, "")),
  );
  const words = BY_WORD.filter(([re]) => re.test(wish)).flatMap(([, l]) => l);
  const moods = BY_MOOD.filter(([re]) => re.test(wish)).flatMap(
    ([, id]) => (MOODS.find((m) => m.id === id)?.looks ?? []) as readonly CustomerLook[],
  );
  const light = LIGHT.test(wish);
  return [...new Set([...named, ...words, ...moods])].filter(
    (l) => choices.includes(l) && !(light && l === "darktable"),
  );
}
