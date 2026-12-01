import { INDUSTRIES, type IndustryId } from "../brief";
import { OPEN_INDUSTRIES, formFor, situationById, situationsFor } from "../situations";

/**
 * 진짜 문답 (P-023 2단계, 2026-11-29 대표 "오픈 이벤트 포스터 만들고 싶어라고 하면 문답을 해 주면서", 안 = docs/design/ux-review-2026-11-26/agent-qa.md).
 * 사장님이 자유롭게 적은 글을 글 AI(/api/auto/understand, claude-haiku-5-5)가 칸에 나눠 넣는다. 이 파일은 서버·화면이 같이 쓰는 순수 부분:
 * - 글 AI 에게 보여 줄 고를 수 있는 업종 · 상황 · 칸 목록 (우리 표 situations.ts 에서)
 * - 글 AI 가 돌려준 값 검사: 표에 없는 id · 사장님 글에 없는 숫자 · 글에 없는 이름은 버린다 (지어 넣지 않음)
 * 질문 순서 · 질문 말 · "이렇게 만들게요" 카드 문장은 우리 표(chatFlow.ts)가 정한다 — 글 AI 는 칸 채우기만.
 */

/** 손님에게 엶 (2026-12-01 대표 "손님이 문답하는 형식으로 진행할 거야"): 로그인 전에도 — 횟수 제한은 서버 /api/auto/understand (같은 연결 하루 30 · 계정 100 · 전체 3,000) */
export const UNDERSTAND_OPEN = true;
/** 한 번에 읽는 글 길이 */
export const UNDERSTAND_MAX = 400;

export type UnderstandGoods = "a2" | "a4" | "web" | "sns";
const GOODS: readonly UnderstandGoods[] = ["a2", "a4", "web", "sns"];

/** 글 AI 가 돌려주는 날 값 (서버 zod 로 꼴만 본 것) */
export type UnderstandRaw = {
  industry: string;
  situation: string;
  goods: string;
  shopName: string;
  menuName: string;
  price: string;
  date: string;
  benefit: string;
  people: string;
  extra: { key: string; value: string }[];
  fixes: { from: string; to: string }[];
};

/** 검사를 거친 값 (빈 칸은 빠짐) */
export type Understood = {
  industry?: IndustryId;
  situation?: string;
  goods?: UnderstandGoods;
  shopName?: string;
  menuName?: string;
  price?: string;
  date?: string;
  benefit?: string;
  people?: string;
  extra?: Record<string, string>;
  /** 흔한 오타로 보이는 낱말 — 말없이 고치지 않고 손님에게 묻는다 ("혹시 '쯔유'인가요?") */
  fixes?: { from: string; to: string }[];
};

/** 글 AI 에게 줄 표: 열린 업종과 그 상황 · 상황마다 칸 (짧은 줄로) */
export function candidateTable(industry: IndustryId | ""): string {
  const inds = industry && OPEN_INDUSTRIES.has(industry) ? [industry] : [...OPEN_INDUSTRIES];
  const lines: string[] = [];
  for (const ind of inds) {
    lines.push(`# ${ind} (${INDUSTRIES.find((i) => i.id === ind)?.label ?? ind})`);
    for (const s of situationsFor(ind)) {
      const f = formFor(s, ind);
      const fields = [f.menus ? "menuName/price" : "", f.offer ? "benefit/date" : "", ...f.extras.map((x) => `${x.key}=${x.label}${x.date ? "(날짜)" : ""}`)].filter(Boolean).join(", ");
      lines.push(`- ${s.id} | ${s.label} | ${fields}`);
    }
  }
  return lines.join("\n");
}

const squash = (s: string) => s.replace(/\s+/g, "");
/** 값 속 숫자가 모두 사장님 글에 있나 (가격 · 날짜 · 할인율을 지어내면 버림) */
function numbersIn(value: string, text: string): boolean {
  const have = new Set(text.replace(/,/g, "").match(/\d+/g) ?? []);
  return (value.replace(/,/g, "").match(/\d+/g) ?? []).every((n) => have.has(n));
}
/** 이름 · 낱말이 사장님 글에 그대로 있나 (띄어쓰기는 무시) */
const wordIn = (value: string, text: string) => squash(text).includes(squash(value));

/** 글에 만들 것을 말했나 (글 AI 가 빠뜨려도 규칙으로 — 2026-11-29 운영 시험: "포스터 만들고 싶어"인데 상품이 비어 오픈 안내 추천인 전단지로 바뀜) */
export function goodsIn(text: string): UnderstandGoods | undefined {
  const hits: [number, UnderstandGoods][] = (
    [
      [/포스터/, "a2"],
      [/전단/, "a4"],
      [/웹\s*배너|배너/, "web"],
      [/인스타|피드|sns/i, "sns"],
    ] as const
  ).flatMap(([re, g]) => {
    const i = text.search(re);
    return i >= 0 ? [[i, g] as [number, UnderstandGoods]] : [];
  });
  return hits.sort((a, b) => a[0] - b[0])[0]?.[1];
}

/** 홍보물에 넣을 글이 아니라 만들어 달라는 부탁인가 ("오픈 이벤트 포스터 만들고 싶어") — 그러면 글을 그대로 넣지 않고 표의 틀로 짠다 */
export function isRequest(text: string): boolean {
  return /(만들고\s*싶|만들어\s*(줘|주세요|주실|주라)|만들래|만들어야|만들려고|부탁|해\s*줘|해\s*주세요)/.test(text) || goodsIn(text) !== undefined;
}

export function checkUnderstood(raw: UnderstandRaw, text: string, current: { industry: IndustryId | ""; situation: string }): Understood {
  const out: Understood = {};
  const t = text.slice(0, UNDERSTAND_MAX);
  const ind = (current.industry || raw.industry) as IndustryId;
  if (!current.industry && OPEN_INDUSTRIES.has(raw.industry as IndustryId)) out.industry = raw.industry as IndustryId;
  const sitId = current.situation || raw.situation;
  if (!current.situation && situationsFor(ind).some((s) => s.id === raw.situation)) out.situation = raw.situation;
  if (GOODS.includes(raw.goods as UnderstandGoods)) out.goods = raw.goods as UnderstandGoods;
  else if (goodsIn(t)) out.goods = goodsIn(t);
  const s = (v: string, max: number) => v.trim().slice(0, max);
  if (raw.shopName.trim() && wordIn(raw.shopName, t)) out.shopName = s(raw.shopName, 40);
  if (raw.menuName.trim() && wordIn(raw.menuName, t)) out.menuName = s(raw.menuName, 40);
  const price = raw.price.replace(/[^\d]/g, "");
  if (price && numbersIn(price, t)) out.price = price;
  // 날짜 · 혜택 · 인원은 숫자가 글에 있을 때만 (숫자 없는 "이번 주말" 같은 말은 글에 그대로 있어야)
  for (const k of ["date", "benefit", "people"] as const) {
    const v = raw[k].trim();
    if (v && (/\d/.test(v) ? numbersIn(v, t) : wordIn(v, t))) out[k] = s(v, 60);
  }
  const keys = new Set(formFor(situationById(sitId), ind).extras.map((x) => x.key));
  const extra = Object.fromEntries(raw.extra.filter((x) => keys.has(x.key) && x.value.trim() && (/\d/.test(x.value) ? numbersIn(x.value, t) : wordIn(x.value, t))).map((x) => [x.key, s(x.value, 200)]));
  if (Object.keys(extra).length) out.extra = extra;
  // 오타 제안: 바꿀 낱말이 글에 있고, 고친 말에 새 숫자가 없고, 짧을 때만 (두 개까지)
  const fixes = raw.fixes.filter((f) => f.from.trim() && f.to.trim() && f.from !== f.to && t.includes(f.from) && f.to.length <= 20 && !/\d/.test(f.to)).slice(0, 2);
  if (fixes.length) out.fixes = fixes.map((f) => ({ from: f.from.trim(), to: f.to.trim() }));
  return out;
}
