import type { MenuItem, ShopInput } from "../options";
import type { SituationForm } from "../situations";
import { exampleMenuOf, fillOf } from "../situationExamples";
import { toPosterLine } from "../posterLine";

/**
 * 같은 것을 두 번 묻지 않기 (P-023 1단계, 2026-11-29 대표 "처음부터 메뉴 가격 떠서 가격을 적었어. 근데 나중에 상세 제작 들어가서도 또 가격 칸이 떠 있고 … 헷갈려").
 * "무엇을 알릴까요?"에 적은 글에서 메뉴 · 가격 · 날짜 · 혜택 · 인원을 읽어, 뒤 차례(상황 칸 · 확인 차례의 메뉴 · 혜택 칸)에 채워 둔다.
 * - 고른 상황의 예시 줄(빈칸 채우기)이 있으면 그 틀로 빈칸 값을 읽는다: "신메뉴 [해물 순두부찌개]" → 메뉴 이름 (문장으로 적었으면 이름꼴로 바꿔 맞춰 봄).
 * - 틀과 다르게 적었으면 글에서 가격("9,000원") · 날짜("12월 24일~26일") · 할인("20%") · 인원("20명")만 찾는다.
 * 지어 넣지 않는다 — 글에 있는 낱말만 옮긴다. 채울 칸이 이미 손님이 적은 값이면 건드리지 않는다 (mergeCarry).
 */
export type Carry = {
  menuName?: string;
  /** 글에 적힌 메뉴 이름 그대로 (메뉴 칸 이름과 같을 때만 칸을 고치면 글도 바꿈) */
  nameText?: string;
  /** 숫자만 ("9000") — 메뉴 가격 칸 값 */
  price?: string;
  /** 글에 적힌 그대로 ("9,000원") — 칸을 고치면 글의 이 부분도 바꾼다 */
  priceText?: string;
  benefit?: string;
  date?: string;
  people?: string;
};

const PRICE = /(\d{1,3}(?:,\d{3})+|\d+)\s*원/g;
const DATE =
  /\d{1,2}\s*월\s*\d{1,2}\s*일(?:\s*\([^)]*\))?(?:\s*[~\-–]\s*(?:\d{1,2}\s*월\s*)?\d{1,2}\s*일(?:\s*\([^)]*\))?)?/;
const PERCENT = /\d{1,2}\s*%(?:\s*할인)?/;
/** 틀 안 빈칸 자리 꼴 (모두 묶지 않는 괄호 — 빈칸 번호가 밀리지 않게) */
const PRICE_ONE = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)\s*원`;
const PERCENT_ONE = String.raw`\d{1,2}\s*%`;
const PEOPLE = /\d+\s*명/;
/** 금액 바로 뒤 혜택 낱말 ("3,000원 할인 쿠폰") */
const PERK_AFTER = /^\s*(?:할인|쿠폰|적립|캐시백|페이백)(?:\s*(?:쿠폰|적립|혜택))*/;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const digits = (s: string) => s.replace(/[^\d]/g, "");

/** 예시 줄 틀로 빈칸 값 읽기: [example, value][] (틀과 맞지 않으면 null) */
function slotsOf(situationId: string | undefined, content: string): [string, string][] | null {
  const { text, words } = fillOf(situationId);
  if (!text || !words.length) return null;
  const fixed: string[] = [];
  let rest = text;
  for (const w of words) {
    const i = rest.indexOf(w);
    if (i < 0) return null;
    fixed.push(rest.slice(0, i));
    rest = rest.slice(i + w.length);
  }
  fixed.push(rest);
  const part = (s: string) => s.trim().split(/\s+/).filter(Boolean).map(esc).join("\\s*");
  // 빈칸 꼴을 예시 낱말로 좁힌다 (가격 · 날짜 · 할인 · 인원) — 글 빈칸과 가격 빈칸이 붙은 틀에서 값이 엉뚱하게 나뉘지 않게
  const slot = (w: string) =>
    new RegExp(PRICE.source).test(w)
      ? `(${PRICE_ONE})`
      : DATE.test(w)
        ? `(${DATE.source})`
        : /%/.test(w)
          ? `(${PERCENT_ONE})`
          : PEOPLE.test(w)
            ? `(${PEOPLE.source})`
            : "(.+?)";
  const body = words
    .map((w, i) => [part(fixed[i]), slot(w)].filter(Boolean).join("\\s*"))
    .join("\\s*");
  const tail = part(fixed[fixed.length - 1]);
  const m = new RegExp(`^\\s*${body}${tail ? `\\s*${tail}` : ""}\\s*$`, "s").exec(content);
  return m ? words.map((w, i) => [w, m[i + 1].trim()]) : null;
}

export function carryFrom(situationId: string | undefined, content: string): Carry {
  const text = content.trim();
  if (!text) return {};
  const out: Carry = {};
  // 문장으로 적어도 포스터 이름꼴로 바꿔 틀에 맞춰 본다 ("쯔유 오뎅탕 새로 나왔어요" → "신메뉴 쯔유 오뎅탕", P-026)
  const slots = slotsOf(situationId, text) ?? slotsOf(situationId, toPosterLine(text));
  if (slots) {
    const menuEx = exampleMenuOf(situationId)?.[0];
    const { text: line } = fillOf(situationId);
    for (const [ex, v] of slots) {
      if (new RegExp(PRICE.source).test(ex)) {
        // 가격 빈칸이 둘이면 뒤 것이 파는 값 ("9,000원 → 8,000원")
        out.priceText = v;
        out.price = digits(v);
      } else if (DATE.test(ex)) out.date = v;
      else if (/%/.test(ex))
        out.benefit = line
          .slice(line.indexOf(ex) + ex.length)
          .trimStart()
          .startsWith("할인")
          ? `${v} 할인`
          : v;
      else if (menuEx && menuEx.includes(ex)) {
        out.menuName = menuEx.replace(ex, v);
        out.nameText = v;
      } else if (PEOPLE.test(ex)) out.people = v;
      else if (!out.menuName && v !== ex) out.menuName = out.nameText = v;
    }
    // 메뉴 빈칸에 가격까지 적었으면 ("쯔유 오뎅탕 2,000원 새로 나왔어요") 이름과 가격을 나눈다 — 가격 빈칸이 따로 없을 때만
    const inName = out.nameText ? Array.from(out.nameText.matchAll(PRICE)).pop() : undefined;
    if (inName && out.nameText && out.menuName && !out.price) {
      const name = out.nameText
        .replace(inName[0], "")
        .replace(/\s{2,}/g, " ")
        .trim();
      out.price = digits(inName[1]);
      out.priceText = inName[0];
      out.menuName = name ? out.menuName.replace(out.nameText, name) : undefined;
      out.nameText = name || undefined;
    }
    return out;
  }
  // 틀과 다르게 적은 글: 낱말 꼴로만 찾는다
  // "3,000원 할인 · 2,000원 쿠폰 · 5,000원 적립"은 파는 가격이 아니라 혜택 (P-029 A 2, 2026-12-01 손님 시험: 할인액이 메뉴 가격 칸에 들어갔음)
  const perkOf = (m: RegExpMatchArray) =>
    PERK_AFTER.exec(text.slice((m.index ?? 0) + m[0].length))?.[0];
  const all = Array.from(text.matchAll(PRICE));
  const perk = all.find((m) => perkOf(m));
  if (perk) out.benefit = `${perk[0]}${perkOf(perk)}`.replace(/\s+/g, " ").trim();
  const prices = all.filter((m) => !perkOf(m));
  if (prices.length) {
    const last = prices[prices.length - 1];
    out.priceText = last[0];
    out.price = digits(last[1]);
    // 첫 가격 바로 앞 짧은 말 = 메뉴 이름 ("쯔유 오뎅탕 2,000원") — 길거나 숫자가 섞이면 옮기지 않음
    const first = prices[0];
    const before =
      text
        .slice(0, first.index)
        .split("\n")
        .pop()
        ?.replace(/[→:·,]\s*$/, "")
        .trim() ?? "";
    if (before && before.length <= 16 && !/\d/.test(before)) out.menuName = out.nameText = before;
  }
  const date = DATE.exec(text);
  if (date) out.date = date[0];
  const pct = PERCENT.exec(text);
  if (pct && !out.benefit) out.benefit = pct[0];
  const people = PEOPLE.exec(text);
  if (people) out.people = people[0];
  return out;
}

/** 알릴 내용과 묶이는 칸 (period = 혜택·기간의 기간, date = 상황의 날짜 칸) */
export type BoundKey = "name" | "price" | "benefit" | "period" | "date" | "people";

/** 이미 손님이 적은 칸은 그대로 — 비었거나 앞서 옮겨 둔 값 그대로면 새 값으로 */
const free = (cur: string | undefined, prev: string | undefined) =>
  !(cur ?? "").trim() || (prev !== undefined && cur === prev);

/**
 * 읽은 값을 뒤 칸에 채울 변경분. 메뉴 칸 첫 줄 · 혜택 · 기간(날짜 칸이 없는 상황) · 날짜 칸(오픈 날짜 · 쉬는 날 …) · 인원.
 * prev = 앞서 옮겨 둔 값 (글을 고쳐 다시 보내면 그 값만 새로 바꾼다).
 */
export function mergeCarry(
  c: Carry,
  prev: Carry,
  shop: Pick<ShopInput, "menus" | "benefit" | "period">,
  extra: Record<string, string>,
  form: SituationForm,
): { shop: Partial<ShopInput>; extra: Record<string, string> | null; filled: BoundKey[] } {
  const shopPatch: Partial<ShopInput> = {};
  const filled: BoundKey[] = [];
  if (form.menus && (c.menuName || c.price)) {
    const m0: MenuItem = shop.menus[0] ?? { name: "", price: "" };
    const name = c.menuName && free(m0.name, prev.menuName) ? c.menuName : m0.name;
    const price = c.price && free(m0.price, prev.price) ? c.price : m0.price;
    if (name !== m0.name || price !== m0.price)
      shopPatch.menus = [{ ...m0, name, price }, ...shop.menus.slice(1)];
    if (name !== m0.name || (c.menuName && name === c.menuName)) filled.push("name");
    if (price !== m0.price || (c.price && price === c.price)) filled.push("price");
  }
  if (form.offer && c.benefit && free(shop.benefit, prev.benefit)) {
    shopPatch.benefit = c.benefit;
    filled.push("benefit");
  }
  const next = { ...extra };
  let touched = false;
  const dateField =
    form.extras.find((x) => x.date && x.required) ?? form.extras.find((x) => x.date);
  if (c.date) {
    if (dateField) {
      if (free(next[dateField.key], prev.date)) {
        next[dateField.key] = c.date;
        touched = true;
        filled.push("date");
      }
    } else if (form.offer && free(shop.period, prev.date)) {
      shopPatch.period = c.date;
      filled.push("period");
    }
  }
  const peopleField = form.extras.find((x) => x.key === "people");
  if (c.people && peopleField && free(next.people, prev.people)) {
    next.people = c.people;
    touched = true;
    filled.push("people");
  }
  return { shop: shopPatch, extra: touched ? next : null, filled };
}

/** 칸을 고치면 알릴 내용의 같은 낱말도 바꾼다 (한 곳으로 묶기) — 글에 그 낱말이 없으면 그대로 */
export function syncContent(content: string, before: string | undefined, after: string): string {
  if (!before || !after.trim() || before === after || !content.includes(before)) return content;
  return content.replace(before, after);
}

/** 묶인 칸 하나 (칸 값 · 글 속 낱말) */
export type BoundPair = { value: string; text: string };
/**
 * 묶인 칸을 고친 뒤: 글의 같은 낱말을 바꾸고 새 묶음을 돌려준다. cur = 고치기 전 칸 값 (옮겨 온 값 그대로일 때만), toText = 칸 값 → 글 꼴.
 * 칸을 비우면 값만 따라가고 글 속 낱말은 남겨 둔다 (다시 적으면 그 자리를 바꿈).
 */
export function rebind(
  b: BoundPair | undefined,
  cur: string,
  value: string,
  content: string,
  toText: (v: string) => string = (v) => v,
): { content: string; bound: BoundPair | undefined } {
  if (!b || b.value !== cur) return { content, bound: b };
  const t = toText(value);
  const next = t.trim() ? syncContent(content, b.text, t) : content;
  return { content: next, bound: next !== content ? { value, text: t } : { ...b, value } };
}

/** 글 속에서 그 가격이 적힌 그대로 ("8000" → 글의 "8,000원"), 없으면 undefined — 칸과 글을 묶을 때 */
export function priceLiteral(text: string, price: string): string | undefined {
  return Array.from(text.matchAll(PRICE)).find((m) => digits(m[1]) === digits(price))?.[0];
}

/** 가격 칸 값(숫자) → 글에 쓰는 꼴 ("8500" → "8,500원") */
export function priceText(price: string): string {
  const d = digits(price);
  return d ? `${Number(d).toLocaleString("ko-KR")}원` : "";
}
