import { feedTextsMatch } from "@/lib/auto/textsMatch";

/**
 * 메뉴판 (2026-11-20 사용자 답, docs/agents/product-conditions.md 2·3회차):
 * 음식점 = 글 목록만 (벽 차림표처럼, 음식 사진 없음) · 카페 = 분류별 글 목록 + 시그니처 사진 ·
 * 한 면 20개까지 · 메뉴 줄마다 분류 · 한 줄 설명 · 그림 AI 가 통째로 그리고 글자 검사 · 한 번에 2장.
 * 순수 계산만 (지시문 · 넣을 글 · 검사). 그리기는 fullRender.ts menuRender.
 */
export const MENU_MAX = 20;
export type MenuKind = "food" | "cafe";
export type MenuItem = { cat?: string; name: string; desc?: string; price: string };
/**
 * 카페 짜임 (2026-11-20 사용자 "카페 메뉴판은 약간 요런 느낌, 카페 메뉴판도 종류가 많다" — 레퍼런스 그림의 짜임만, 메뉴·문구·색은 안 옮김):
 * list = 분류별 한 단 목록 + 시그니처 사진 하나 · grid = 위 대표 메뉴 사진 줄(최대 4) + 분류를 두 단으로 + 아래 안내 줄.
 */
export const CAFE_STYLES = ["list", "grid"] as const;
export type CafeStyle = (typeof CAFE_STYLES)[number];
/**
 * 한 번에 그리는 장 (서버 api/auto/menu 와 화면 아래 띠 "세로 2:3 · N장"이 같이 씀 — 2026-11-27 카피·디자인 기준집 4장:
 * 비용이 드는 버튼의 수량은 화면에 박지 않고 실제 주문 조건에서). 카페에 대표 메뉴가 있으면 목록형 + 격자형, 아니면 목록형 두 장
 */
export function menuStyles(kind: MenuKind, hasSignature: boolean): CafeStyle[] {
  return kind === "cafe" && hasSignature ? ["list", "grid"] : ["list", "list"];
}
export type MenuFooter = { label: string; value: string };
export const SIGNATURE_MAX = 4;
export const FOOTER_MAX = 3;
export type MenuBoardInput = {
  kind: MenuKind;
  shop: string;
  title?: string;
  signature?: string;
  items: MenuItem[];
  style?: CafeStyle;
  signatures?: string[];
  footer?: MenuFooter[];
};

const t = (s: string | undefined) =>
  (s ?? "")
    .replace(/["\n\r]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const items = (m: MenuBoardInput) =>
  m.items.filter((i) => t(i.name) && t(i.price)).slice(0, MENU_MAX);
const footer = (m: MenuBoardInput) =>
  (m.footer ?? [])
    .map((f) => ({ label: t(f.label), value: t(f.value) }))
    .filter((f) => f.label && f.value)
    .slice(0, FOOTER_MAX);

/** 분류 순서대로 묶음 (분류 없는 메뉴는 이름 없는 묶음) */
function groups(list: MenuItem[]): { cat: string; items: MenuItem[] }[] {
  const out: { cat: string; items: MenuItem[] }[] = [];
  for (const i of list) {
    const cat = t(i.cat);
    const g = out.find((x) => x.cat === cat);
    if (g) g.items.push(i);
    else out.push({ cat, items: [i] });
  }
  return out;
}

/** grid 의 대표 메뉴 (메뉴 목록에 있는 이름만, 최대 4) — 위 사진 줄에만 나오고 아래 목록에는 다시 안 나온다 */
export function signatureItems(m: MenuBoardInput): MenuItem[] {
  if (m.kind !== "cafe" || m.style !== "grid") return [];
  const names = (m.signatures ?? []).map(t);
  return items(m)
    .filter((i) => names.includes(t(i.name)))
    .slice(0, SIGNATURE_MAX);
}

/** 그림에 들어갈 글 (글자 검사가 하나씩 대조). 같은 가격은 한 번만 적힌다 (검사는 가격 개수를 따로 센다) */
export function menuTexts(m: MenuBoardInput): string[] {
  const sigs = signatureItems(m);
  const all = [
    t(m.shop),
    t(m.title),
    // 대표 메뉴만 든 분류는 목록에 머리글이 안 나온다 (사진 줄로 감)
    ...groups(items(m)).flatMap((g) => [
      g.items.every((i) => sigs.includes(i)) ? "" : g.cat,
      ...g.items.flatMap((i) => [t(i.name), t(i.desc), t(i.price)]),
    ]),
    ...footer(m).flatMap((f) => [f.label, f.value]),
  ].filter(Boolean);
  return [...new Set(all)];
}

export function menuPrompt(m: MenuBoardInput, aspect: string): string {
  const q = (s: string) => `"${s.replace(/"/g, "'")}"`;
  const sigs = signatureItems(m);
  const line = (i: MenuItem) =>
    `- ${q(t(i.name))} ... ${q(t(i.price))}${t(i.desc) ? ` (small line under it: ${q(t(i.desc))})` : ""}`;
  // 2026-11-20 시험: "[식사]" 대괄호가 그대로 찍힘 → 분류는 "Category heading" 줄로
  const list = groups(items(m).filter((i) => !sigs.includes(i)))
    .map((g) =>
      [g.cat ? `Category heading ${q(g.cat)}:` : "", ...g.items.map(line)]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n");
  const foot = footer(m);
  const style =
    m.kind === "food"
      ? [
          "Style: a classic Korean restaurant wall menu (차림표). Typography is the hero: the menu list itself is the design.",
          "No photos, no illustrations of food or dishes at all. Decoration is limited to rules, dotted leader lines between name and price, a subtle paper texture and at most one small simple ornament.",
          "Use a confident, highly legible Korean typeface (a bold brush-like or heavy serif title, a clean gothic or myeongjo for the list).",
        ]
      : m.style === "grid"
        ? [
            "Style: a calm, premium Korean cafe menu board on a soft warm neutral background with thin dark rules and generous spacing. Category headings in spaced-out letters with a thin rule under each; menu names on the left, prices right-aligned in a clean column.",
            `Top: the shop name in a thin-ruled title box. Under it, a signature row of ${sigs.length} items side by side, each with its own small clean product photo on the same neutral background (same camera angle and size for all), the name under the photo and the price under the name: ${sigs.map((i) => `${q(t(i.name))} ${q(t(i.price))}`).join(", ")}. These items appear only in this row, not again in the list.`,
            "Below the signature row: the remaining categories arranged in two columns, balanced by length. No other photos or food illustrations.",
          ]
        : [
            "Style: a modern Korean cafe menu board. Group the list under each category heading with clear spacing; the list is the hero.",
            `Exactly one photo: the signature item ${q(t(m.signature) || t(items(m)[0]?.name))}, as a small appetizing product photo (about 20-25% of the area) that does not cover any text. No other photos or food illustrations.`,
            "Clean, airy layout, tone-on-tone colors taken from the signature item, a clean gothic for the list, thin rules.",
          ];
  return [
    `Create a finished, print-ready Korean menu board, ${aspect} portrait, for a ${m.kind === "food" ? "restaurant" : "cafe"} named ${q(t(m.shop))}.`,
    t(m.title)
      ? `Title at the top: ${q(t(m.title))}. The shop name ${q(t(m.shop))} appears once, smaller.`
      : `The shop name ${q(t(m.shop))} is the title at the top.`,
    ...style,
    `The menu, in this exact order (print only the heading text and the quoted texts, never the words "Category heading" and never brackets):`,
    list,
    foot.length
      ? `At the bottom, a small info block with a thin rule above it, each line with the label on the left and the value on the right: ${foot.map((f) => `${q(f.label)} ${q(f.value)}`).join(", ")}.`
      : "",
    "Every menu name, description and price must be printed EXACTLY as given: same Korean characters, same numbers, same commas and 원, each menu item exactly once, each price right beside its own item. Never translate, abbreviate, reorder or invent items.",
    "Do not add any other text, prices, numbers, dates, phone numbers, logos, badges or English words besides the given texts. Keep every text fully inside the image, well aligned and easy to read from a table.",
    // 2026-11-20 시험: 그을린 종이를 나무 탁자 위에 놓은 모양 → 가장자리에 나무 바탕이 보임
    "The menu design fills the whole image edge to edge as a flat printed sheet: no table, wood, wall, frame, torn or burnt paper edges, and no background around the sheet.",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * 메뉴판 검사: 넣은 글이 다 있고 새 숫자가 없어야 (feedTextsMatch) + 메뉴 이름마다 한 번만 + 가격이 메뉴 수만큼.
 * 이름이 다른 이름 속에 들어 있는 경우(순대 · 순대국밥)는 줄 단위로 센다.
 */
export function menuProblems(m: MenuBoardInput, seen: string[]): string[] {
  const flat = (s: string) => s.normalize("NFC").replace(/\s+/g, "");
  const lines = seen.map((l) => flat(l.replace(/^\s*~+/, "")));
  const match = feedTextsMatch(menuTexts(m), seen);
  const out = [
    ...match.missing.map((x) => `빠짐: ${x}`),
    ...match.extraNumbers.map((x) => `새 숫자: ${x}`),
  ];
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
