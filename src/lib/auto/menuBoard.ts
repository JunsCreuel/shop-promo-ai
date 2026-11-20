import { feedTextsMatch } from "@/lib/event/feedImage";

/**
 * 메뉴판 (2026-11-20 사용자 답, docs/agents/product-conditions.md 2·3회차):
 * 음식점 = 글 목록만 (벽 차림표처럼, 음식 사진 없음) · 카페 = 분류별 글 목록 + 시그니처 사진 하나 ·
 * 한 면 20개까지 · 메뉴 줄마다 분류 · 한 줄 설명 · 그림 AI 가 통째로 그리고 글자 검사 · 한 번에 2장.
 * 순수 계산만 (지시문 · 넣을 글 · 검사). 그리기는 fullRender.ts menuRender.
 */
export const MENU_MAX = 20;
export type MenuKind = "food" | "cafe";
export type MenuItem = { cat?: string; name: string; desc?: string; price: string };
export type MenuBoardInput = { kind: MenuKind; shop: string; title?: string; signature?: string; items: MenuItem[] };

const t = (s: string | undefined) => (s ?? "").replace(/["\n\r]+/g, " ").replace(/\s+/g, " ").trim();
const items = (m: MenuBoardInput) => m.items.filter((i) => t(i.name) && t(i.price)).slice(0, MENU_MAX);

/** 분류 순서대로 묶음 (분류 없는 메뉴는 이름 없는 묶음) */
function groups(m: MenuBoardInput): { cat: string; items: MenuItem[] }[] {
  const out: { cat: string; items: MenuItem[] }[] = [];
  for (const i of items(m)) {
    const cat = t(i.cat);
    const g = out.find((x) => x.cat === cat);
    if (g) g.items.push(i);
    else out.push({ cat, items: [i] });
  }
  return out;
}

/** 그림에 들어갈 글 (글자 검사가 하나씩 대조). 같은 가격은 한 번만 적힌다 (검사는 가격 개수를 따로 센다) */
export function menuTexts(m: MenuBoardInput): string[] {
  const all = [t(m.shop), t(m.title), ...groups(m).flatMap((g) => [g.cat, ...g.items.flatMap((i) => [t(i.name), t(i.desc), t(i.price)])])].filter(Boolean);
  return [...new Set(all)];
}

export function menuPrompt(m: MenuBoardInput, aspect: string): string {
  const q = (s: string) => `"${s.replace(/"/g, "'")}"`;
  const list = groups(m)
    .map((g) => [g.cat ? `[${g.cat}]` : "", ...g.items.map((i) => `- ${q(t(i.name))} ... ${q(t(i.price))}${t(i.desc) ? ` (small line under it: ${q(t(i.desc))})` : ""}`)].filter(Boolean).join("\n"))
    .join("\n");
  const style =
    m.kind === "food"
      ? [
          "Style: a classic Korean restaurant wall menu (차림표). Typography is the hero: the menu list itself is the design.",
          "No photos, no illustrations of food or dishes at all. Decoration is limited to rules, dotted leader lines between name and price, a subtle paper or wood texture and at most one small simple ornament.",
          "Use a confident, highly legible Korean typeface (a bold brush-like or heavy serif title, a clean gothic or myeongjo for the list).",
        ]
      : [
          "Style: a modern Korean cafe menu board. Group the list under each category header with clear spacing; the list is the hero.",
          `Exactly one photo: the signature item ${q(t(m.signature) || t(items(m)[0]?.name))}, as a small appetizing product photo (about 20-25% of the area) that does not cover any text. No other photos or food illustrations.`,
          "Clean, airy layout, tone-on-tone colors taken from the signature item, a clean gothic for the list, thin rules.",
        ];
  return [
    `Create a finished, print-ready Korean menu board, ${aspect} portrait, for a ${m.kind === "food" ? "restaurant" : "cafe"} named ${q(t(m.shop))}.`,
    t(m.title) ? `Title at the top: ${q(t(m.title))}. The shop name ${q(t(m.shop))} appears once, smaller.` : `The shop name ${q(t(m.shop))} is the title at the top.`,
    ...style,
    "The menu, in this exact order (category headers in brackets are printed without the brackets):",
    list,
    "Every menu name, description and price must be printed EXACTLY as given: same Korean characters, same numbers, same commas and 원, each menu item exactly once, each price right beside its own item. Never translate, abbreviate, reorder or invent items.",
    "Do not add any other text, prices, numbers, dates, phone numbers, logos, badges or English words besides the given texts. Keep every text fully inside the image, well aligned and easy to read from a table.",
    "The menu design fills the whole image edge to edge: never show it as a mockup on a table, wall or in a frame.",
  ].join("\n");
}

/**
 * 메뉴판 검사: 넣은 글이 다 있고 새 숫자가 없어야 (feedTextsMatch) + 메뉴 이름마다 한 번만 + 가격이 메뉴 수만큼.
 * 이름이 다른 이름 속에 들어 있는 경우(순대 · 순대국밥)는 줄 단위로 센다.
 */
export function menuProblems(m: MenuBoardInput, seen: string[]): string[] {
  const flat = (s: string) => s.normalize("NFC").replace(/\s+/g, "");
  const lines = seen.map((l) => flat(l.replace(/^\s*~+/, "")));
  const match = feedTextsMatch(menuTexts(m), seen);
  const out = [...match.missing.map((x) => `빠짐: ${x}`), ...match.extraNumbers.map((x) => `새 숫자: ${x}`)];
  const list = items(m);
  for (const i of list) {
    const n = flat(t(i.name));
    const longer = list.map((o) => flat(t(o.name))).filter((o) => o !== n && o.includes(n));
    const count = lines.filter((l) => l.includes(n) && !longer.some((o) => l.includes(o))).length;
    if (count > 1) out.push(`${t(i.name)} ${count}번`);
  }
  const priceCount = lines.reduce((s, l) => s + (l.match(/\d[\d,]*원/g)?.length ?? 0), 0);
  if (priceCount < list.length) out.push(`가격 ${priceCount}개 (메뉴 ${list.length}개)`);
  return [...new Set(out)];
}
