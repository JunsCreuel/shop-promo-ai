import { GOALS, factsOf, missingOf, type Brief, type Missing } from "./brief";
import { cutStart, editSeconds, round1, type Cut, type CutText, type EditPlan, type FactKey } from "./edit";
import { absentFacts, addFacts, readTime, tallOf } from "./facts";
import { focusOf } from "./focus";
import { STEP, wishCount, type Habit } from "./habit";
import { beatAt, rhythmOf, type BeatKind, type Reference, type Rhythm } from "./reference";
import { ROLES, ROLE_SHORT, frameFor, spotFor, type Source } from "./source";
import { viewsOf, type View } from "./views";

/**
 * 원본에서 본 것 + 홍보 정보 + 참고 영상 + 가게 의견 → 서로 다른 편집안 둘.
 * 문구는 적힌 사실(brief)과 원본에 적힌 한 줄(source.say)에서만 나온다. 원본이 빠지면 그 문구도 같이 빠진다.
 */
type Line = { text: string; size: CutText["size"]; from?: number; fact?: FactKey };

/** 손님의 궁금한 점을 눈으로 풀어 주는 정도 */
function proof(s: Source): number {
  if (!s.say) return 0;
  const kind = { inside: 5, detail: 3, action: 3, sign: 2, place: 2, whole: 1 }[s.role];
  return kind + (s.moments.some((m) => m.kind === "reveal") ? 3 : 0) + (s.ask ? 1 : 0);
}
const best = (list: readonly View[], score: (s: View) => number): View | null => [...list].sort((a, b) => score(b) - score(a))[0] ?? null;
const size = (s: Source) => (s.subject.x1 - s.subject.x0) * (s.subject.y1 - s.subject.y0);

/** 쓸 구간: 드러나는 순간이 있으면 조금 앞에서 시작해 드러난 뒤까지 남긴다 */
function span(s: View, want: number, lead = 0.8): { from: number; seconds: number; turn: number | null } {
  if (s.kind === "photo") return { from: 0, seconds: round1(want), turn: null };
  const turn = (s.moments.find((m) => m.kind === "reveal") ?? s.moments.find((m) => m.kind === "change"))?.at ?? null;
  const from = round1(Math.max(s.from, (turn ?? 0) - lead));
  const need = turn === null ? want : Math.max(want, turn - from + 0.9);
  return { from, seconds: round1(Math.max(0.5, Math.min(need, s.to - from))), turn: turn === null ? null : round1(turn - from) };
}

type Draft = { source: Source; want: "whole" | "close"; lines: Line[]; seconds: number; from?: number; reason: string; next: string; beat?: BeatKind; ref?: Reference | null };

function toCut(d: Draft, id: string, keep?: Cut): Cut {
  const frame = keep?.frame ?? frameFor(d.source, d.want);
  const spot = spotFor(d.source, frame, tallOf(d.lines));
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

export function planEdits({ brief, sources, refs = [], habit, focus = "" }: { brief: Brief; sources: readonly Source[]; refs?: readonly Reference[]; habit?: Habit; /** 강조할 부분 (맞는 자료를 두 안에 모두 쓴다) */ focus?: string }): Planned {
  const rhythm = rhythmOf(refs, brief, sources);
  const missing = missingOf(brief);
  if (!sources.length) return { plans: [], missing, rhythm, advice: [] };
  const facts = factsOf(brief);
  const more = (w: Parameters<typeof wishCount>[1]) => (habit ? wishCount(habit, w) * STEP : 0);
  const priceMore = more("priceLonger") + (rhythm.priceHold ? 0.6 : 0);
  const endMore = more("endLonger");
  const quietText = more("lessText") > 0 || rhythm.noDouble !== null;
  const pool = sources.flatMap(viewsOf);
  const single = sources.length === 1 && pool.length === 1;

  const wanted = focusOf(focus, pool);
  const answer = wanted ? (proof(wanted) > 0 ? wanted : null) : best(pool.filter((s) => proof(s) > 0), proof);
  const lead = answer ?? wanted;
  // 가장 넓은 컷: 전체 모습이 없으면 대상이 가장 작게(넓게) 잡힌 원본
  // 영상 한 편에서 고르면 뒤쪽(동작이 끝난 모습)
  const wide = best(pool.filter((s) => s !== lead || single), (s) => (s.role === "whole" ? 10 : 0) - size(s) + (s.kind === "video" ? pool.indexOf(s) * 0.001 : 0)) ?? pool[0];
  const extra = best(pool.filter((s) => s !== lead && s !== wide), (s) => (s.kind === "video" && !s.still ? 5 : 0) + (s.role === "action" || s.role === "detail" ? 1 : 0));
  const heart = lead ?? extra ?? wide;

  // 동영상이 먼저 끝나면 글을 읽는 동안 마지막 화면이 남는다
  const continued = (cut: Cut, s: Source) => (s.kind === "video" ? round1(Math.min(cut.from + cut.seconds, s.length)) : 0);
  const closeLines = (price: boolean) => lines({ text: facts.shop, fact: "shop", size: "mid" }, price && { text: facts.price, fact: "price", size: "big" }, { text: facts.action, fact: "action", size: "small" });

  /* ── 안 1: 궁금한 점부터 ── */
  const a: Cut[] = [];
  const tease = rhythm.tease && extra && extra.kind === "video" && answer ? extra : null;
  if (tease) {
    const sp = span(tease, 1.2);
    a.push(toCut({ source: tease, want: "close", lines: [], seconds: sp.seconds, from: sp.from, reason: "핵심 장면 앞 짧은 예고", next: "핵심 장면", beat: "first", ref: rhythm.tease }, "a-tease"));
  }
  const toWide = facts.price ? "전체 모습과 가격" : "전체 모습";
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
        reason: wanted && !answer ? "강조할 부분으로 고른 장면" : answer ? `${answer.ask ? `"${answer.ask}"에 답하는 장면` : "상품의 장점이 보이는 장면"}${heartSpan.turn ? ` · 원본 ${round1(heartSpan.from + heartSpan.turn)}초` : ""}` : heart.kind === "video" && !heart.still ? "움직임이 있는 영상" : "상품이 가장 크게 보이는 사진",
        next: extra && extra !== heart && !tease ? "자막 없는 다른 장면" : toWide,
        beat: "reveal",
        ref: rhythm.answerFirst ?? rhythm.tease,
      },
      "a-answer",
    ),
  );
  if (extra && extra !== heart && !tease) {
    const still = extra.kind === "photo" && rhythm.noStill ? 0.8 : 1.4;
    const limit = Math.min(still, rhythm.firstChange === null ? 1 : Math.max(0.7, rhythm.firstChange));
    const sp = span(extra, limit);
    a.push(toCut({ source: extra, want: "close", lines: [], seconds: sp.seconds, from: sp.from, reason: extra.kind === "photo" ? `${ROLES[extra.role]} 사진` : `${ROLES[extra.role]} 영상, 동작 끝까지`, next: toWide, beat: "quiet", ref: rhythm.quiet }, "a-extra"));
  }
  const offer = lines(!quietText && say.length > 0 && heart !== wide && { text: facts.product, fact: "product", size: "mid" }, { text: facts.price, fact: "price", size: "big" });
  const wideSpan = span(wide, offer.length ? Math.max(1.8, readTime(offer)) + (facts.price ? priceMore : 0) : 1.6);
  const closeup = heart === wide ? a[a.length - 1] : undefined;
  if (offer.length || heart !== wide) a.push(toCut({ source: wide, want: "whole", lines: offer, seconds: wideSpan.seconds, from: closeup ? continued(closeup, wide) : wideSpan.from, reason: facts.price ? "전체 모습과 가격" : "전체 모습", next: "같은 화면에 가게 이름과 안내" }, "a-offer"));
  const before = a[a.length - 1];
  const endA = closeLines(Boolean(facts.price));
  a.push(toCut({ source: wide, want: "whole", lines: endA, seconds: Math.max(2.2, readTime(endA.filter((l) => l.text !== facts.price)) + endMore), from: continued(before, wide), reason: facts.price ? "가격 · 가게 이름 · 마감 안내" : "가게 이름 · 마감 안내", next: "끝", beat: "ending", ref: rhythm.used[0] ?? null }, "a-end", before.source === wide.id ? before : undefined));

  /* ── 안 2: 공지부터 ── */
  const b: Cut[] = [];
  const notice = lines({ text: facts.headline || facts.shop, fact: facts.headline ? "headline" : "shop", size: "big" }, { text: facts.until, fact: "until", size: "mid", from: 0.7 });
  const firstSpan = span(wide, Math.max(1.8, readTime(notice)));
  b.push(toCut({ source: wide, want: "whole", lines: notice, seconds: firstSpan.seconds, from: firstSpan.from, reason: "첫 화면에 소식과 마감", next: facts.price ? "같은 화면에 가격" : "자막 없는 상품 장면", beat: "first", ref: rhythm.used[0] ?? null }, "b-notice"));
  if (facts.price) b.push(toCut({ source: wide, want: "whole", lines: [{ text: facts.price, fact: "price", size: "big" }], seconds: Math.max(1.4, readTime([{ text: facts.price, fact: "price", size: "big" }])) + priceMore, from: continued(b[0], wide), reason: "가격만 크게", next: "자막 없는 상품 장면" }, "b-price", b[0]));
  const show = heart === wide ? extra ?? wide : heart;
  const told = b[b.length - 1];
  // 같은 장면뿐이면 앞으로 돌아가지 않고 이어서 보여 준다
  const onward = show === wide ? continued(told, wide) : null;
  const left = onward === null || show.kind === "photo" ? null : round1(show.length - onward);
  const showWant = show.kind === "photo" && rhythm.noStill ? 0.8 : 1.4;
  const showSpan = onward === null || left === null ? span(show, showWant) : { from: onward, seconds: Math.min(showWant, left), turn: null };
  if (left === null || left >= 0.6) b.push(toCut({ source: show, want: "close", lines: [], seconds: showSpan.seconds, from: showSpan.from, reason: "자막 없는 상품 장면", next: "같은 화면에 가게 이름과 안내", beat: "quiet", ref: rhythm.quiet }, "b-show"));
  const shown = b[b.length - 1];
  const endB = closeLines(false);
  b.push(toCut({ source: show, want: "close", lines: endB, seconds: Math.max(2.2, readTime(endB)) + endMore, from: continued(shown, show), reason: "가게 이름 · 마감 안내", next: "끝" }, "b-end", shown.source === show.id ? shown : undefined));

  const news = GOALS[brief.goal].word ? `${GOALS[brief.goal].word} 안내` : "소식";
  const question = answer?.ask ?? "";
  const notes = [facts.morePrices ? `영상에 넣은 가격: ${facts.price}` : "", endMore || priceMore || quietText ? "이 가게에서 전에 고른 편집 조건 반영" : ""].filter(Boolean);
  const plan = (id: string, name: string, who: string, why: string, cuts: Cut[]): EditPlan => {
    const used = new Set(cuts.map((c) => c.source));
    return {
      id,
      name,
      who,
      question: id === "answer" ? question : "",
      why,
      cuts: cuts.filter((c) => c.seconds > 0),
      unused: sources.filter((s) => !used.has(s.id)).map((s) => ({ source: s.id, why: s.still ? "움직임이 거의 없는 영상" : s.kind === "photo" && s.role === "action" ? "동작이 멈춘 사진" : "비슷한 장면이 이미 있음" })),
      notes,
      // 글을 줄이기로 했으면 상품 이름은 다시 채우지 않는다
      ...(quietText ? { dropped: ["product" as const] } : {}),
    };
  };
  // 앞 컷이 짧아 자리를 얻지 못한 정보까지 확인한다
  const whole = (e: EditPlan): EditPlan => addFacts(e, brief, absentFacts(e, brief), sources);
  const plans = [
    plan("answer", `${ROLE_SHORT[(tease ?? heart).role]} 먼저`, "처음 보는 손님", `첫 장면 ${ROLE_SHORT[(tease ?? heart).role]}, 마지막 장면 ${news}`, a),
    plan("notice", `${GOALS[brief.goal].word || "소식"} 먼저`, "이미 아는 손님", `첫 장면 ${news}, 이어서 ${ROLE_SHORT[show.role]}`, b),
  ].map(whole);
  return { plans, missing, rhythm, advice: adviceFor(sources, answer, wide) };
}

/** 추가 촬영을 한 번만 부탁한다면 */
function adviceFor(sources: readonly Source[], answer: Source | null, wide: Source): string[] {
  if (!answer) return ["상품 안쪽이나 장점이 보이는 영상 3초"];
  if (answer.kind === "photo" && answer.role === "inside") return ["한 조각을 빼서 안쪽이 보이는 영상 3초"];
  if (wide.role !== "whole") return ["상품 전체가 보이는 영상 3초"];
  return sources.some((s) => s.kind === "video" && !s.still) ? [] : ["만드는 손동작이 처음부터 끝까지 나오는 영상 3초"];
}

/** 추천할 안: 궁금한 점을 풀어 줄 장면이 있으면 그쪽 */
export const recommend = (p: Planned): string => (p.plans[0] && p.plans[0].question ? p.plans[0].id : p.plans[1]?.id ?? "");

/** 홍보 정보를 고치면 영상 속 같은 글도 바꾼다 (손으로 고친 글은 그대로).
 *  글이 길어지면 읽을 수 있게 장면도 늘리되, 전부터 읽기에 짧게 줄여 둔 장면은 그대로 둔다 */
export function refreshFacts(e: EditPlan, brief: Brief): EditPlan {
  const facts = factsOf(brief);
  const texts = e.cuts.map((c) => c.texts.map((x) => (x.fact && facts[x.fact] !== x.text ? { ...x, text: facts[x.fact] } : x)));
  /** 앞 장면부터 떠 있던 글은 다시 읽지 않는다 */
  const need = (all: CutText[][], i: number) => readTime(all[i].filter((x) => !all[i - 1]?.some((o) => o.text === x.text)));
  const old = e.cuts.map((c) => c.texts);
  return {
    ...e,
    cuts: e.cuts.map((c, i) => {
      const same = c.texts.every((x, n) => x === texts[i][n]);
      if (same) return c;
      return { ...c, texts: texts[i], seconds: c.seconds >= need(old, i) - 0.05 ? Math.max(c.seconds, Math.ceil(need(texts, i) * 10) / 10) : c.seconds };
    }),
  };
}

/** 정보를 고쳤을 때 편집안: 있던 자막을 바꾸고, 자리가 없던 정보는 더한다 (아직 손대지 않은 안에만) */
export const refit = (e: EditPlan, brief: Brief, sources: readonly Source[]): EditPlan => {
  const next = refreshFacts(e, brief);
  return addFacts(next, brief, absentFacts(next, brief), sources);
};

/** 다시 편집한 뒤 안마다 실제로 달라진 시간 · 장면 */
export function changesOf(before: EditPlan, after: EditPlan, nameOf: (id: string) => string): string[] {
  const out: string[] = [];
  const [x, y] = [editSeconds(before), editSeconds(after)];
  if (x !== y) out.push(`전체 ${x}초 → ${y}초`);
  after.cuts.forEach((c, i) => {
    const old = before.cuts.find((p) => p.id === c.id);
    const label = c.texts.find((t) => t.text.trim())?.text || nameOf(c.source);
    if (!old) out.push(`${i + 1}번 장면 추가: ${label}`);
    else if (old.seconds !== c.seconds) out.push(`${i + 1}번 ${label}: ${old.seconds}초 → ${c.seconds}초`);
    else if (old.source !== c.source || old.from !== c.from) out.push(`${i + 1}번 장면 교체: ${nameOf(c.source)}`);
    else if (old.texts.length !== c.texts.length) out.push(`${i + 1}번 ${label}: 자막 ${old.texts.length}개 → ${c.texts.length}개`);
  });
  for (const c of before.cuts) if (!after.cuts.some((p) => p.id === c.id)) out.push(`장면 제외: ${nameOf(c.source)}`);
  return out;
}

/** 글자와 음악을 빼고도 남는 두 안의 차이 */
export type Difference = { label: string; x: string; y: string };
export function differences(x: EditPlan, y: EditPlan, nameOf: (id: string) => string): Difference[] {
  const order = (e: EditPlan) => e.cuts.map((c) => c.source).filter((s, i, all) => s !== all[i - 1]);
  const [ox, oy] = [order(x), order(y)];
  const out: Difference[] = [];
  const add = (label: string, a: string, b: string) => void out.push({ label, x: a, y: b });
  const [fx, fy] = [x.cuts[0], y.cuts[0]];
  if (ox[0] !== oy[0]) add("첫 장면", nameOf(ox[0]), nameOf(oy[0]));
  else if (fx && fy && Math.abs(fx.from - fy.from) > 0.5) add("첫 장면", `${nameOf(ox[0])} ${fx.from}초`, `${nameOf(oy[0])} ${fy.from}초`);
  if (ox.join() !== oy.join()) add("장면 순서", ox.map(nameOf).join(" → "), oy.map(nameOf).join(" → "));
  if (new Set(ox).size !== new Set(oy).size) add("사용한 자료", `${new Set(ox).size}개`, `${new Set(oy).size}개`);
  if (editSeconds(x) !== editSeconds(y)) add("길이", `${editSeconds(x)}초`, `${editSeconds(y)}초`);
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
