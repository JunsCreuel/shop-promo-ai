import { GOALS, factsOf as allFacts, forVideo, type Brief } from "./brief";
import { cutAt, floor1, round1, type Cut, type CutText, type EditPlan, type FactKey } from "./edit";
import { seenAt, spotFor, type Source } from "./source";

/** 영상에 나가는 정보 */
const factsOf = (b: Brief) => allFacts(forVideo(b));

/** 글 덩이의 높이와 사이 (그리기 drawReel 과 같은 짐작) */
const TALL: Record<CutText["size"], number> = { huge: 150, big: 120, mid: 82, small: 68 };
const GAP = 12;
export const tallOf = (lines: readonly Pick<CutText, "size">[]) => lines.reduce((n, l) => n + TALL[l.size] + GAP, 0);
/** 글을 읽는 데 드는 시간 */
export const readTime = (lines: readonly { text: string; fact?: FactKey; size?: CutText["size"] }[]) => 0.6 + lines.reduce((n, l) => n + l.text.replace(/\s/g, "").length, 0) * 0.11;

/** 끝 장면에 쌓는 차례와 크기 */
const CLOSE = { shop: "mid", product: "mid", price: "big", action: "small" } as const;
export type CloseFact = keyof typeof CLOSE;
/** 적혀 있는 정보의 이름 (마감만 적었으면 "예약 마감") */
export const factName = (key: CloseFact, b: Brief): string => {
  const goal = GOALS[b.goal];
  return key === "action" ? [b.until.trim() && goal.until, b.contact.trim() && goal.word && goal.channel].filter(Boolean).join(" · ") || "안내" : { shop: "가게 이름", product: "상품명", price: "가격" }[key];
};
const flat = (v: string) => v.replace(/\s/g, "");

/** 적었는데 영상에는 나오지 않는 정보. 담당자가 뺀 것은 세지 않는다 */
export function absentFacts(e: EditPlan, brief: Brief): CloseFact[] {
  const facts = factsOf(brief);
  const texts = [...e.cuts.flatMap((c) => c.texts), ...(e.lines ?? [])].filter((x) => x.text.trim());
  const all = flat(texts.map((x) => x.text).join(" "));
  const told = (k: CloseFact) => texts.some((x) => x.fact === k || (k === "product" && x.fact === "headline")) || all.includes(flat(facts[k]));
  return (Object.keys(CLOSE) as CloseFact[]).filter((k) => facts[k] && !e.dropped?.includes(k) && !told(k));
}

/** 마지막 컷에 빠진 정보를 더한다. 손으로 쓴 글은 그대로, 자리와 읽는 시간은 다시 잰다 */
export function addFacts(e: EditPlan, brief: Brief, keys: readonly CloseFact[], sources: readonly Source[]): EditPlan {
  const last = e.cuts[e.cuts.length - 1];
  const source = sources.find((s) => s.id === last?.source);
  if (!last || !source || !keys.length) return e;
  const facts = factsOf(brief);
  const fresh = keys.filter((k) => facts[k]).map((k) => ({ text: facts[k], fact: k as FactKey, size: CLOSE[k] as CutText["size"], from: 0, to: null }));
  const rank = (x: Pick<CutText, "fact">) => (Object.keys(CLOSE) as string[]).indexOf(x.fact ?? "");
  const kept = last.texts.filter((x) => x.text.trim());
  const auto = kept.every((x) => x.fact);
  const spot = auto || !kept.length ? spotFor(seenAt(source, last.from), last.frame, tallOf([...kept, ...fresh])) : kept[0];
  const style = { place: spot.place, look: spot.look, ink: spot.ink };
  const lines: CutText[] = [...kept.map((x) => (auto ? { ...x, ...style } : x))];
  for (const x of fresh) {
    const at = lines.findIndex((l) => l.fact && rank(l) > rank(x));
    lines.splice(at < 0 ? lines.length : at, 0, { ...x, ...style });
  }
  const cut: Cut = { ...last, texts: lines, seconds: round1(source.kind === "video" ? Math.max(last.seconds, Math.min(floor1(source.length - last.from), readTime(lines))) : Math.max(last.seconds, readTime(lines))) };
  const dropped = e.dropped?.filter((k) => !(keys as readonly FactKey[]).includes(k));
  return { ...e, cuts: [...e.cuts.slice(0, -1), cut], ...(dropped ? { dropped } : {}) };
}

/** 글에 든 가격과 날짜 (단위까지) */
export const figures = (text: string): string[] => flat(text).replace(/,/g, "").match(/\d+(?:\.\d+)?만?원|\d+월\d+일/g) ?? [];
const won = (v: string) => (v.endsWith("원") ? String(Math.round(Number(v.replace(/만?원/, "")) * (v.includes("만") ? 10_000 : 1))) : v);

/** 손으로 쓴 글 가운데 지금 정보에 없는 가격 · 날짜가 남은 것 */
export function oddFigures(text: string, brief: Brief): string[] {
  const known = new Set(figures([brief.price, brief.until, brief.notice, brief.hours, brief.product].join(" ")).map(won));
  return [...new Set(figures(text).filter((f) => !known.has(won(f))))];
}
/** line = 시각에 고정한 자막. 잠근 자막은 정보를 고쳐도 그대로라 같이 본다 */
export function oddTexts(e: EditPlan, brief: Brief): { index: number; line?: string; text: string }[] {
  const odd = (x: { text: string; fact?: FactKey }) => (!x.fact || e.locks?.includes("text")) && oddFigures(x.text, brief).length > 0;
  return [...e.cuts.flatMap((c, index) => c.texts.filter(odd).map((x) => ({ index, text: x.text }))), ...(e.lines ?? []).filter(odd).map((x) => ({ index: cutAt(e, x.start).index, line: x.id, text: x.text }))];
}
