import { factsOf, missingOf, type Brief, type Missing } from "./brief";
import { cutStart, editSeconds, round1, type Cut, type CutText, type EditPlan, type FactKey } from "./edit";
import { STEP, wishCount, type Habit } from "./habit";
import { beatAt, rhythmOf, type BeatKind, type Reference, type Rhythm } from "./reference";
import { ROLES, frameFor, spotFor, type Source } from "./source";

/**
 * 원본에서 본 것 + 홍보 정보 + 참고 영상 + 가게 의견 → 서로 다른 편집안 둘.
 * 문구는 적힌 사실(brief)과 원본에 적힌 한 줄(source.say)에서만 나온다. 원본이 빠지면 그 문구도 같이 빠진다.
 */
type Line = { text: string; size: CutText["size"]; from?: number; fact?: FactKey };
const TALL: Record<CutText["size"], number> = { huge: 150, big: 120, mid: 82, small: 68 };
const GAP = 12;

/** 글을 읽는 데 드는 시간 */
const readTime = (lines: readonly Line[]) => 0.6 + lines.reduce((n, l) => n + l.text.replace(/\s/g, "").length, 0) * 0.11;

/** 손님의 궁금한 점을 눈으로 풀어 주는 정도 */
function proof(s: Source): number {
  if (!s.say) return 0;
  const kind = { inside: 5, detail: 3, action: 3, sign: 2, place: 2, whole: 1 }[s.role];
  return kind + (s.moments.some((m) => m.kind === "reveal") ? 3 : 0) + (s.ask ? 1 : 0);
}
const best = (list: readonly Source[], score: (s: Source) => number) => [...list].sort((a, b) => score(b) - score(a))[0] ?? null;
const size = (s: Source) => (s.subject.x1 - s.subject.x0) * (s.subject.y1 - s.subject.y0);

/** 쓸 구간: 드러나는 순간이 있으면 조금 앞에서 시작해 드러난 뒤까지 남긴다 */
function span(s: Source, want: number, lead = 0.8): { from: number; seconds: number; turn: number | null } {
  if (s.kind === "photo") return { from: 0, seconds: round1(want), turn: null };
  const turn = (s.moments.find((m) => m.kind === "reveal") ?? s.moments.find((m) => m.kind === "change"))?.at ?? null;
  const from = round1(Math.max(0, (turn ?? 0) - lead));
  const need = turn === null ? want : Math.max(want, turn - from + 0.9);
  return { from, seconds: round1(Math.max(0.5, Math.min(need, s.length - from))), turn: turn === null ? null : round1(turn - from) };
}

type Draft = { source: Source; want: "whole" | "close"; lines: Line[]; seconds: number; from?: number; reason: string; next: string; beat?: BeatKind; ref?: Reference | null };

function toCut(d: Draft, id: string, keep?: Cut): Cut {
  const frame = keep?.frame ?? frameFor(d.source, d.want);
  const tall = d.lines.reduce((n, l) => n + TALL[l.size] + GAP, 0);
  const spot = spotFor(d.source, frame, tall);
  const at = d.ref && d.beat ? beatAt(d.ref, d.beat) : undefined;
  return {
    id,
    source: d.source.id,
    from: d.from ?? 0,
    seconds: round1(d.seconds),
    frame,
    motion: "none",
    texts: d.lines.map((l) => ({ text: l.text, ...(l.fact ? { fact: l.fact } : {}), size: l.size, place: spot.place, look: spot.look, ink: spot.ink, from: l.from ?? 0, to: null })),
    volume: d.source.hasSound ? 1 : 0,
    reason: d.reason,
    next: d.next,
    ...(d.ref && at !== undefined ? { like: { ref: d.ref.id, at } } : {}),
  };
}

const lines = (...all: (Line | false | "")[]): Line[] => all.filter((l): l is Line => Boolean(l) && Boolean((l as Line).text));

export type Planned = { plans: EditPlan[]; missing: Missing[]; rhythm: Rhythm; advice: string[] };

export function planEdits({ brief, sources, refs = [], habit }: { brief: Brief; sources: readonly Source[]; refs?: readonly Reference[]; habit?: Habit }): Planned {
  const rhythm = rhythmOf(refs, brief, sources);
  const missing = missingOf(brief);
  if (!sources.length) return { plans: [], missing, rhythm, advice: [] };
  const facts = factsOf(brief);
  const more = (w: Parameters<typeof wishCount>[1]) => (habit ? wishCount(habit, w) * STEP : 0);
  const priceMore = more("priceLonger") + (rhythm.priceHold ? 0.6 : 0);
  const endMore = more("endLonger");
  const quietText = more("lessText") > 0;

  const answer = best(sources.filter((s) => proof(s) > 0), proof);
  // 가장 넓은 컷: 전체 모습이 없으면 대상이 가장 작게(넓게) 잡힌 원본
  const wide = best(sources.filter((s) => s !== answer || sources.length === 1), (s) => (s.role === "whole" ? 10 : 0) - size(s)) ?? sources[0];
  const extra = best(sources.filter((s) => s !== answer && s !== wide), (s) => (s.kind === "video" && !s.still ? 5 : 0) + (s.role === "action" || s.role === "detail" ? 1 : 0));
  const heart = answer ?? extra ?? wide;

  // 동영상이 먼저 끝나면 글을 읽는 동안 마지막 화면이 남는다
  const continued = (cut: Cut, s: Source) => (s.kind === "video" ? round1(Math.min(cut.from + cut.seconds, s.length)) : 0);
  const closeLines = (price: boolean) => lines({ text: facts.shop, fact: "shop", size: "mid" }, price && { text: facts.price, fact: "price", size: "big" }, { text: facts.action, fact: "action", size: "small" });

  /* ── 안 1: 궁금한 점부터 ── */
  const a: Cut[] = [];
  const tease = rhythm.tease && extra && extra.kind === "video" && answer ? extra : null;
  if (tease) {
    const sp = span(tease, 1.2);
    a.push(toCut({ source: tease, want: "close", lines: [], seconds: sp.seconds, from: sp.from, reason: "답을 보여 주기 전에 짧게 기대하게 하는 동작", next: "동작이 끝나는 순간 답이 되는 장면으로", beat: "first", ref: rhythm.tease }, "a-tease"));
  }
  const say: Line[] = answer ? [{ text: answer.say, size: "mid" }] : [];
  const leadWant = Math.max(1.2, (say.length ? readTime(say) : 1.4) - (wishCount(habit ?? { shop: "", log: [] }, "leadShorter") ? 0.3 : 0));
  const heartSpan = span(heart, leadWant);
  // 답이 움직임 속에서 드러나면 문구는 드러난 뒤에 붙인다
  if (say.length && heartSpan.turn) {
    say[0].from = heartSpan.turn;
    heartSpan.seconds = round1(Math.max(heartSpan.seconds, heartSpan.turn + readTime(say)));
  }
  a.push(
    toCut(
      {
        source: heart,
        want: "close",
        // 궁금한 점을 풀어 줄 장면이 없으면 어떤 상품인지부터 알린다
        lines: say.length ? say : lines({ text: facts.product, fact: "product", size: "mid" }),
        seconds: say.length ? heartSpan.seconds : Math.max(heartSpan.seconds, readTime(lines({ text: facts.product, fact: "product", size: "mid" }))),
        from: heartSpan.from,
        reason: answer ? `${answer.ask ? `"${answer.ask}"의 답이 눈으로 보이는 장면` : "사고 싶은 까닭이 가장 또렷한 장면"}${heartSpan.turn ? ` · 원본 ${round1(heartSpan.from + heartSpan.turn)}초에 드러남` : ""}` : "가진 원본 가운데 상품이 가장 가까이 보이는 장면",
        next: extra && extra !== heart && !tease ? "눈길을 잡았으니 자막을 비우고 다른 모습으로" : "전체 모습에서 가격을 읽게",
        beat: "reveal",
        ref: rhythm.answerFirst ?? rhythm.tease,
      },
      "a-answer",
    ),
  );
  if (extra && extra !== heart && !tease) {
    const limit = rhythm.firstChange === null ? 1 : Math.min(1.4, Math.max(0.7, rhythm.firstChange));
    const sp = span(extra, limit);
    a.push(toCut({ source: extra, want: "close", lines: [], seconds: sp.seconds, from: sp.from, reason: extra.kind === "photo" ? `${ROLES[extra.role]} 사진 · 움직임이 없어 짧게만` : `${ROLES[extra.role]} · 동작이 끝나는 데까지`, next: "전체 모습에서 가격을 읽게", beat: "quiet", ref: rhythm.quiet }, "a-extra"));
  }
  const offer = lines(!quietText && say.length > 0 && heart !== wide && { text: facts.product, fact: "product", size: "mid" }, { text: facts.price, fact: "price", size: "big" });
  const wideSpan = span(wide, offer.length ? Math.max(1.8, readTime(offer)) + (facts.price ? priceMore : 0) : 1.6);
  const closeup = heart === wide ? a[a.length - 1] : undefined;
  if (offer.length || heart !== wide) a.push(toCut({ source: wide, want: "whole", lines: offer, seconds: wideSpan.seconds, from: closeup ? continued(closeup, wide) : wideSpan.from, reason: facts.price ? "모양과 크기가 가장 넓게 보이는 장면에서 가격을 읽게" : "모양과 크기가 가장 넓게 보이는 장면", next: "같은 화면을 이어 가격은 두고 가게 이름과 안내로" }, "a-offer"));
  const before = a[a.length - 1];
  const endA = closeLines(Boolean(facts.price));
  a.push(toCut({ source: wide, want: "whole", lines: endA, seconds: Math.max(2.2, readTime(endA.filter((l) => l.text !== facts.price)) + endMore), from: continued(before, wide), reason: "가격을 남긴 채 어디서 · 언제까지인지 알리는 자리", next: "끝", beat: "ending", ref: rhythm.used[0] ?? null }, "a-end", before.source === wide.id ? before : undefined));

  /* ── 안 2: 공지부터 ── */
  const b: Cut[] = [];
  const notice = lines({ text: facts.headline || facts.shop, fact: facts.headline ? "headline" : "shop", size: "big" }, { text: facts.until, fact: "until", size: "mid", from: 0.7 });
  const firstSpan = span(wide, Math.max(1.8, readTime(notice)));
  b.push(toCut({ source: wide, want: "whole", lines: notice, seconds: firstSpan.seconds, from: firstSpan.from, reason: "이미 아는 손님이 찾는 소식을 첫 화면에", next: facts.price ? "같은 화면에서 가격만 읽게" : "자막을 비우고 가장 좋은 장면으로", beat: "first", ref: rhythm.used[0] ?? null }, "b-notice"));
  if (facts.price) b.push(toCut({ source: wide, want: "whole", lines: [{ text: facts.price, fact: "price", size: "big" }], seconds: Math.max(1.4, readTime([{ text: facts.price, fact: "price", size: "big" }])) + priceMore, from: continued(b[0], wide), reason: "가격을 다른 글 없이 혼자 읽히게", next: "가격을 읽자마자 바로 잘라 장면으로" }, "b-price", b[0]));
  const show = heart === wide ? extra ?? wide : heart;
  const showSpan = span(show, 1.4);
  b.push(toCut({ source: show, want: "close", lines: [], seconds: showSpan.seconds, from: showSpan.from, reason: "자막을 비워 상품만 보이게", next: "같은 화면에 가게 이름과 마감 · 접수처를", beat: "quiet", ref: rhythm.quiet }, "b-show"));
  const shown = b[b.length - 1];
  const endB = closeLines(false);
  b.push(toCut({ source: show, want: "close", lines: endB, seconds: Math.max(2.2, readTime(endB)) + endMore, from: continued(shown, show), reason: "가게 이름 · 마감 · 접수처를 한 번에", next: "끝" }, "b-end", shown));

  const question = answer?.ask ?? "";
  const notes = [facts.morePrices ? "가격이 여러 줄이라 첫 줄만 영상에 넣었어요." : "", endMore || priceMore || quietText ? "이 가게가 남긴 의견을 길이에 반영했어요." : ""].filter(Boolean);
  const plan = (id: string, name: string, who: string, why: string, cuts: Cut[]): EditPlan => {
    const used = new Set(cuts.map((c) => c.source));
    return {
      id,
      name,
      who,
      question: id === "answer" ? question : "",
      why,
      cuts: cuts.filter((c) => c.seconds > 0),
      unused: sources.filter((s) => !used.has(s.id)).map((s) => ({ source: s.id, why: s.still ? "거의 움직이지 않는 영상" : s.kind === "photo" && s.role === "action" ? "동작이 멈춘 사진이라 뺌" : "앞의 장면들로 충분해서 뺌" })),
      notes,
    };
  };
  const plans = [
    plan("answer", answer ? "궁금한 점부터" : "가까운 모습부터", "처음 보는 손님", answer ? `${ROLES[answer.role]}이 사고 싶은 까닭을 바로 보여 줘요.` : "궁금한 점을 풀어 줄 장면이 아직 없어 가장 가까운 모습으로 시작해요.", a),
    plan("notice", "공지부터", "이미 아는 손님", "무엇을 언제까지인지 먼저 읽혀요.", b),
  ];
  return { plans, missing, rhythm, advice: adviceFor(sources, answer, wide) };
}

/** 추가 촬영을 한 번만 부탁한다면 */
function adviceFor(sources: readonly Source[], answer: Source | null, wide: Source): string[] {
  if (!answer) return ["상품의 속이나 가장 자랑하고 싶은 부분이 보이게 3초만 찍어 주세요."];
  if (answer.kind === "photo" && answer.role === "inside") return ["한 조각을 옆으로 빼서 안쪽이 보이게 3초만 찍어 주세요."];
  if (wide.role !== "whole") return ["상품 전체가 한눈에 보이게 한 걸음 물러나 3초만 찍어 주세요."];
  return sources.some((s) => s.kind === "video" && !s.still) ? [] : ["손이 움직이기 시작해서 끝날 때까지 3초만 찍어 주세요."];
}

/** 추천할 안: 궁금한 점을 풀어 줄 장면이 있으면 그쪽 */
export const recommend = (p: Planned): string => (p.plans[0] && p.plans[0].question ? p.plans[0].id : p.plans[1]?.id ?? "");

/** 홍보 정보를 고치면 영상 속 같은 글도 바꾼다 (손으로 고친 글은 그대로) */
export function refreshFacts(e: EditPlan, brief: Brief): EditPlan {
  const facts = factsOf(brief);
  return { ...e, cuts: e.cuts.map((c) => ({ ...c, texts: c.texts.map((x) => (x.fact && facts[x.fact] !== x.text ? { ...x, text: facts[x.fact] } : x)) })) };
}

/** 글자와 음악을 빼고도 남는 두 안의 차이 */
export function differences(x: EditPlan, y: EditPlan, nameOf: (id: string) => string): string[] {
  const order = (e: EditPlan) => e.cuts.map((c) => c.source).filter((s, i, all) => s !== all[i - 1]);
  const [ox, oy] = [order(x), order(y)];
  const out: string[] = [];
  if (ox[0] !== oy[0]) out.push(`첫 화면: ${nameOf(ox[0])} / ${nameOf(oy[0])}`);
  if (ox.join() !== oy.join()) out.push(`차례: ${ox.map(nameOf).join(" → ")} / ${oy.map(nameOf).join(" → ")}`);
  if (new Set(ox).size !== new Set(oy).size) out.push(`쓴 원본: ${new Set(ox).size}개 / ${new Set(oy).size}개`);
  if (editSeconds(x) !== editSeconds(y)) out.push(`길이: ${editSeconds(x)}초 / ${editSeconds(y)}초`);
  return out;
}

/** 중요한 컷(글이 바뀌거나 원본이 바뀌는 곳)을 가까운 박자에 맞춘다. 0.25초보다 멀면 그대로 */
export function snapToBeats(e: EditPlan, beats: readonly number[]): EditPlan {
  const cuts = e.cuts.map((c) => ({ ...c }));
  for (let i = 1; i < cuts.length; i++) {
    if (cuts[i].source === cuts[i - 1].source) continue;
    const at = cutStart({ cuts }, i);
    const near = [...beats].sort((x, y) => Math.abs(x - at) - Math.abs(y - at))[0];
    if (near === undefined || Math.abs(near - at) > 0.25) continue;
    // 앞 컷을 늘리면 동영상 원본의 끝을 넘을 수 있어 줄이기만 한다
    const by = Math.min(0, near - at);
    cuts[i - 1].seconds = Math.max(0.5, Math.round((cuts[i - 1].seconds + by) * 100) / 100);
  }
  return { ...e, cuts };
}
