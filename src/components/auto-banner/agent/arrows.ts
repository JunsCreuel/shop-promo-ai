/**
 * 에이전트 하나에서 만들 것으로 뻗는 화살표 (2026-12-04 대표 "마인드맵으로 예를 들자면 에이전트 1번 화살표 카드뉴스 2번 화살표 블로그 3번 화살표 포스터").
 * 어느 대화에서든 다른 것을 만들어 달라고 하면 알아듣고, 하던 이야기를 들고 그 대화로 이어 간다.
 */
export type Arrow = "cards" | "blog" | "promo";

const NOUN: Readonly<Record<Arrow, RegExp>> = {
  cards: /카드\s*뉴스|카드\s*배너/,
  blog: /블로그\s*(?:글|포스팅|포스트)/,
  promo: /포스터|전단지?|웹\s*배너|배너|인스타\s*피드|피드|홍보물/,
};
/** 만들 것과 "만들어 줘" 사이에 올 수 있는 말 ("포스터 잘 만드는 법"은 부탁이 아님) */
const GLUE = /(?:\s|도|를|을|으로|로|용|하나|한\s*장|좀|바로|이어서|같이|다시)*/.source;
const DO =
  /(?:만들(?:어|고\s*싶|래|자)|그려|뽑아|써\s*(?:줘|주|줄)|작성|제작|바꿔|부탁|해\s*(?:줘|주|줄))[^\n]*/
    .source;
/** 글 끝이 만들 것이면 부탁 (포스터는 글 속에 흔한 말이라 "포스터도 · 포스터로"만) */
const END = {
  cards: /(?:도|으로|로)?[\s.!~]*$/.source,
  blog: /(?:도|으로|로)?[\s.!~]*$/.source,
  promo: /(?:도|으로|로)[\s.!~]*$/.source,
};
const ask = (a: Arrow) => new RegExp(`(?:${NOUN[a].source})(?:${GLUE}${DO}|${END[a]})`);
const ASKS = (Object.keys(NOUN) as Arrow[]).map((a) => [a, ask(a)] as const);

/** 무엇을 만들어 달라고 했나. 둘을 말했으면 뒤에 말한 것 ("포스터 말고 카드뉴스로") */
export function arrowIn(text: string): Arrow | null {
  const hits = ASKS.flatMap(([a, re]) => {
    const m = re.exec(text);
    return m ? [[a, m.index] as const] : [];
  });
  return hits.sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
}

const POINTING =
  /(?:이걸로|이거로|이거|그걸로|그거|이\s*내용(?:으로)?|같은\s*내용(?:으로)?|그럼|그리고|이번엔|이번에는)(?=\s|$)/g;
/** 부탁 말을 뺀 이야기 ("이걸로 카드뉴스도 만들어 줘" → 빈 글) */
export function storyOf(text: string): string {
  let t = text;
  for (const [, re] of ASKS) t = t.replace(re, " ");
  return t
    .replace(POINTING, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s.,!~]+|[\s.,!~]+$/g, "");
}

/** 이어 갈 대화에 건넬 첫말: 이야기가 없는 부탁이면 하던 이야기를 붙인다 (points = 이미 만든 글의 짧은 줄, 포스터에 넣을 것) */
export function carryStory(
  to: Arrow,
  said: string,
  story: string,
  points: readonly string[] = [],
): string {
  const before =
    to === "promo"
      ? [storyOf(story).slice(0, 120), points.join(", ")].filter(Boolean).join(": ")
      : storyOf(story);
  if (storyOf(said) || !before) return said;
  // 포스터는 첫말이 그대로 넣을 내용이 되므로 "이걸로" 없이
  return to !== "promo"
    ? `${said}\n${before}`
    : `${before} ${NOUN.promo.exec(said)?.[0] ?? "포스터"} 만들어 줘`;
}

export const ARROW_SOON: Readonly<Record<Exclude<Arrow, "promo">, string>> = {
  cards: "카드뉴스는 준비 중이에요.",
  blog: "블로그 글은 준비 중이에요.",
};

// 같은 탭에서 화면을 넘어가는 동안만 (새로 고침하면 없음)
let bag: { to: Arrow; text: string; photos: string[] } | null = null;
export function passOn(to: Arrow, text: string, photos: string[] = []): void {
  bag = text.trim() ? { to, text: text.trim(), photos } : null;
}
/** 첫말과 같이 건넨 사진 주소 (첫말을 받기 전에, 한 번만) */
export function takePassedPhotos(to: Arrow): string[] {
  if (bag?.to !== to) return [];
  const { photos } = bag;
  bag = { ...bag, photos: [] };
  return photos;
}
export const isPassed = (to: Arrow): boolean => bag?.to === to;
/** 건네받은 첫말 (한 번만) */
export function takePassed(to: Arrow): string {
  if (bag?.to !== to) return "";
  const { text } = bag;
  bag = null;
  return text;
}
