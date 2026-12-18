import { GOALS, factsOf as allFacts, forVideo, missingOf, type Brief, type Missing } from "./brief";
import { cutStart, editSeconds, floor1, onFrame, round1, sec, type Cut, type CutText, type EditPlan, type FactKey } from "./edit";
import { absentFacts, addFacts, readTime, tallOf } from "./facts";
import { focusOf } from "./focus";
import { STEP, wishCount, type Habit } from "./habit";
import { beatAt, rhythmOf, type BeatKind, type Reference, type Rhythm } from "./reference";
import { ROLES, ROLE_SHORT, frameFor, seenAt, spotFor, type Source } from "./source";
import { viewsOf, type View } from "./views";

/** 영상에 나가는 정보 (가격 · 기간을 게시글에만 두면 빠진다) */
const factsOf = (b: Brief) => allFacts(forVideo(b));

/**
 * 원본에서 본 것 + 홍보 정보 + 참고 영상 + 가게 의견 → 서로 다른 편집안 둘.
 * 문구는 적힌 사실(brief)과 원본에 적힌 한 줄(source.say)에서만 나온다. 원본이 빠지면 그 문구도 같이 빠진다.
 */
type Line = { text: string; size: CutText["size"]; from?: number; fact?: FactKey };

/** 같은 사진을 이어서 보이는 가장 긴 시간 */
const STILL_MOST = 3;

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
  const seen = seenAt(d.source, d.from ?? 0);
  const frame = keep?.frame ?? frameFor(seen, d.want);
  const spot = spotFor(seen, frame, tallOf(d.lines));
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

export type Planned = { plans: EditPlan[]; /** 쓸 장면이 하나뿐이라 안도 하나 */ one?: boolean; /** 강조할 장면을 찾아 첫 안의 첫 장면으로 둠 */ asked?: boolean; missing: Missing[]; rhythm: Rhythm; advice: string[] };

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

  const continued = (cut: Cut, s: Source) => (s.kind === "video" ? round1(Math.min(cut.from + cut.seconds, s.length)) : 0);
  const closeLines = (price: boolean) => lines({ text: facts.shop, fact: "shop", size: "mid" }, price && { text: facts.price, fact: "price", size: "big" }, { text: facts.action, fact: "action", size: "small" });
  /** 이 컷 뒤로 같은 장면이 끊기지 않고 더 이어지는 길이 */
  const roomAfter = (cut: Cut) => {
    const v = pool.find((o) => o.id === cut.source && o.kind === "video" && cut.from >= o.from - 0.15 && cut.from < o.to);
    return v ? floor1(v.to - cut.from - cut.seconds) : 0;
  };
  const has = (cuts: readonly Cut[], v: View) => cuts.some((c) => c.source === v.id && (v.kind === "photo" || Math.min(c.from + c.seconds, v.to) - Math.max(c.from, v.from) > 0.3));
  const asLine = (x: CutText): Line => ({ text: x.text, size: x.size, fact: x.fact, from: x.from });
  /** 같은 화면에 글만 다시 얹는다. 영상은 이어지는 길이까지만 */
  const relined = (cut: Cut, all: Line[], most: number, plus = 0): Cut => {
    const source = sources.find((s) => s.id === cut.source) ?? wide;
    const want = Math.max(2, cut.seconds, readTime(all));
    const seconds = source.kind === "video" ? Math.min(cut.seconds + roomAfter(cut), want + plus) : Math.min(most, want) + plus;
    const spot = spotFor(seenAt(source, cut.from), cut.frame, tallOf(all));
    return { ...cut, seconds: round1(seconds), texts: all.map((l) => ({ text: l.text, ...(l.fact ? { fact: l.fact } : {}), size: l.size, place: spot.place, look: spot.look, ink: spot.ink, from: l.from ?? 0, to: null })) };
  };
  /**
   * 마지막 장면. 글만 바뀌는 정지 화면으로 시간을 채우지 않는다.
   * 아직 안 쓴 장면 → 이어지는 영상 → 앞 장면에 글이 있으면 거기에 합치고, 글 없는 장면 뒤면 앞에서 쓴 다른 사진으로 돌아간다.
   */
  const finish = (cuts: Cut[], all: Line[], id: string): void => {
    const priced = all.some((l) => l.fact === "price");
    const extra = (joined: boolean) => endMore + (priced && (joined || !cuts.some((c) => c.texts.some((x) => x.fact === "price"))) ? priceMore : 0);
    const last = cuts[cuts.length - 1];
    const want = round1(Math.min(STILL_MOST, Math.max(2, readTime(all))) + extra(false));
    const about = { reason: `${priced ? "가격 · " : ""}가게 이름 · 마감 안내`, next: "끝", beat: "ending" as const, ref: rhythm.used[0] ?? null };
    const fresh = best(pool.filter((v) => !has(cuts, v) && (v.kind === "photo" || v.to - v.from >= 1.6)), (v) => ({ place: 3, whole: 2, inside: 1, detail: 1, action: 0, sign: 0 })[v.role] + (v.kind === "video" && !v.still ? 0.5 : 0));
    const room = roomAfter(last);
    if (!fresh && room >= 1.6) {
      const source = sources.find((s) => s.id === last.source) ?? wide;
      return void cuts.push(toCut({ source, want: last.frame.view === "whole" ? "whole" : "close", lines: all, seconds: Math.min(want, room), from: round1(last.from + last.seconds), ...about }, id, last));
    }
    const other = fresh ?? (last.texts.length ? [] : [...cuts]).reverse().flatMap((c) => (c.source === last.source ? [] : pool.filter((v) => v.id === c.source && v.kind === "photo")))[0];
    if (other) {
      const room = other.kind === "video" ? floor1(other.to - other.from) : want;
      const cut = toCut({ source: other, want: other.role === "whole" ? "whole" : "close", lines: all, seconds: Math.min(want, room), from: other.from, ...about }, id);
      return void cuts.push(fresh ? cut : { ...cut, again: true, reason: `${about.reason}, 앞 사진으로 마무리` });
    }
    // 한 화면에 글이 몰리지 않게 상품 이름은 첫 장면으로 옮긴다
    const left = last.texts.filter((x) => !all.some((l) => (l.fact && l.fact === x.fact) || l.text.includes(x.text))).map(asLine);
    const [first] = cuts;
    const moves = cuts.length > 1 && first.texts.length < 2 ? left : [];
    if (moves.length) cuts[0] = relined(first, [...first.texts.map(asLine), ...moves], STILL_MOST);
    const joined = [...(moves.length ? [] : left), ...all];
    cuts[cuts.length - 1] = { ...relined(last, joined, STILL_MOST, extra(true)), reason: about.reason, next: about.next };
  };

  /* ── 안 1: 궁금한 점부터 ── */
  const a: Cut[] = [];
  // 강조할 장면을 정했으면 그 장면으로 시작한다 (예고 컷 없음)
  const tease = !wanted && rhythm.tease && extra && extra.kind === "video" && answer ? extra : null;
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
  // 사진이 이어지면 글만 바뀌는 정지 화면이 되므로 한 컷에 모은다
  const stuck = closeup !== undefined && roomAfter(closeup) < 1.2;
  if ((offer.length || heart !== wide) && !stuck) {
    const seconds = closeup ? Math.min(wideSpan.seconds, roomAfter(closeup)) : wideSpan.seconds;
    a.push(toCut({ source: wide, want: "whole", lines: offer, seconds, from: closeup ? continued(closeup, wide) : wideSpan.from, reason: facts.price ? "전체 모습과 가격" : "전체 모습", next: "가게 이름과 안내" }, "a-offer"));
  }
  finish(a, closeLines(Boolean(facts.price)), "a-end");

  /* ── 안 2: 공지부터 ── */
  const b: Cut[] = [];
  const notice = lines({ text: facts.headline || facts.shop, fact: facts.headline ? "headline" : "shop", size: "big" }, { text: facts.until, fact: "until", size: "mid", from: 0.7 });
  const firstSpan = span(wide, Math.max(1.8, readTime(notice)));
  b.push(toCut({ source: wide, want: "whole", lines: notice, seconds: firstSpan.seconds, from: firstSpan.from, reason: "첫 화면에 소식과 마감", next: facts.price ? "같은 화면에 가격" : "자막 없는 상품 장면", beat: "first", ref: rhythm.used[0] ?? null }, "b-notice"));
  // 영상이면 움직임이 이어지는 동안 가격을, 사진이면 마지막 장면에서 가격을 보인다
  const told = roomAfter(b[0]) >= 1.4 && Boolean(facts.price);
  if (told) b.push(toCut({ source: wide, want: "whole", lines: [{ text: facts.price, fact: "price", size: "big" }], seconds: Math.min(roomAfter(b[0]), Math.max(1.4, readTime([{ text: facts.price, fact: "price", size: "big" }])) + priceMore), from: continued(b[0], wide), reason: "가격만 크게", next: "자막 없는 상품 장면" }, "b-price", b[0]));
  // 첫 안에서 안 쓴 장면 → 첫 안의 마지막 장면 순서로 골라 두 안의 장면과 끝맺음이 갈리게 한다 (강조할 부분을 정했으면 그것부터)
  const show = best(pool.filter((v) => !has(b, v)), (v) => (v === wanted ? 100 : 0) + (has(a, v) ? 0 : 20) + (has(a.slice(-1), v) ? 6 : 0) + proof(v) + (v.kind === "video" && !v.still ? 5 : 0));
  if (show) {
    const sp = span(show, show.kind === "photo" && rhythm.noStill ? 0.8 : 1.4);
    b.push(toCut({ source: show, want: "close", lines: [], seconds: sp.seconds, from: sp.from, reason: "자막 없는 상품 장면", next: "가게 이름과 안내", beat: "quiet", ref: rhythm.quiet }, "b-show"));
  }
  finish(b, closeLines(!told && Boolean(facts.price)), "b-end");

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
    plan("notice", `${GOALS[brief.goal].word || "소식"} 먼저`, "이미 아는 손님", `첫 장면 ${news}, 이어서 ${ROLE_SHORT[(show ?? wide).role]}`, b),
  ].map(whole);
  // 장면이 하나뿐이면 글만 다른 두 안이 된다: 하나만 낸다
  const same = pool.length === 1 || plans[0].cuts.map((c) => `${c.source}@${c.from}`).join() === plans[1].cuts.map((c) => `${c.source}@${c.from}`).join();
  return { plans: same ? [plans[0]] : plans, one: same, ...(wanted ? { asked: true } : {}), missing, rhythm, advice: adviceFor(sources, answer, wide) };
}

/** 추가 촬영을 한 번만 부탁한다면 */
function adviceFor(sources: readonly Source[], answer: Source | null, wide: Source): string[] {
  if (!answer) return ["상품 안쪽이나 장점이 보이는 영상 3초"];
  if (answer.kind === "photo" && answer.role === "inside") return ["한 조각을 빼서 안쪽이 보이는 영상 3초"];
  if (wide.role !== "whole") return ["상품 전체가 보이는 영상 3초"];
  return sources.some((s) => s.kind === "video" && !s.still) ? [] : ["만드는 손동작이 처음부터 끝까지 나오는 영상 3초"];
}

/** 추천할 안: 궁금한 점을 풀어 줄 장면이 있으면 그쪽 */
export const recommend = (p: Planned): string => (p.asked || p.plans[0]?.question ? p.plans[0] : (p.plans[1] ?? p.plans[0]))?.id ?? "";

/** 다듬는 편집에서는 같은 글만 바꾼다. 장면 길이 · 다른 자막 · 소리는 그대로이고, 자막 줄을 잠갔으면 글도 그대로 */
export function refreshWords(e: EditPlan, brief: Brief): EditPlan {
  if (e.locks?.includes("text")) return e;
  const facts = factsOf(brief);
  const fresh = <T extends { text: string; fact?: FactKey }>(x: T): T => (x.fact && facts[x.fact] !== x.text ? { ...x, text: facts[x.fact] } : x);
  // 가격 · 기간을 게시글에만 두면 그 자막은 빠진다
  const kept = (x: { text: string; fact?: FactKey }) => !x.fact || Boolean(x.text);
  return { ...e, cuts: e.cuts.map((c) => ({ ...c, texts: c.texts.map(fresh).filter(kept) })), ...(e.lines ? { lines: e.lines.map(fresh).filter(kept) } : {}) };
}
/** 홍보 정보를 고치면 영상 속 같은 글도 바꾼다 (손으로 고친 글은 그대로).
 *  글이 길어지면 읽을 수 있게 장면도 늘리되, 전부터 읽기에 짧게 줄여 둔 장면은 그대로 둔다 */
export function refreshFacts(e: EditPlan, brief: Brief, sources: readonly Source[] = []): EditPlan {
  const facts = factsOf(brief);
  const texts = e.cuts.map((c) => c.texts.map((x) => (x.fact && facts[x.fact] !== x.text ? { ...x, text: facts[x.fact] } : x)).filter((x) => !x.fact || x.text));
  /** 앞 장면부터 떠 있던 글은 다시 읽지 않는다 */
  const need = (all: CutText[][], i: number) => readTime(all[i].filter((x) => !all[i - 1]?.some((o) => o.text === x.text)));
  const old = e.cuts.map((c) => c.texts);
  return {
    ...e,
    cuts: e.cuts.map((c, i) => {
      const same = c.texts.length === texts[i].length && c.texts.every((x, n) => x === texts[i][n]);
      if (same) return c;
      // 영상은 원본이 남은 만큼만 늘린다 (멈춘 화면으로 채우지 않게)
      const video = sources.find((s) => s.id === c.source && s.kind === "video");
      const most = video ? Math.max(c.seconds, floor1(video.length - c.from)) : Infinity;
      return { ...c, texts: texts[i], seconds: c.seconds >= need(old, i) - 0.05 ? Math.min(most, Math.max(c.seconds, Math.ceil(need(texts, i) * 10) / 10)) : c.seconds };
    }),
  };
}

/** 정보를 고쳤을 때 편집안: 있던 자막을 바꾸고, 자리가 없던 정보는 더한다 (아직 손대지 않은 안에만) */
export const refit = (e: EditPlan, brief: Brief, sources: readonly Source[]): EditPlan => {
  const next = refreshFacts(e, brief, sources);
  return addFacts(next, brief, absentFacts(next, brief), sources);
};

/** 다시 편집한 뒤 안마다 실제로 달라진 시간 · 장면 */
export function changesOf(before: EditPlan, after: EditPlan, nameOf: (id: string) => string): string[] {
  const out: string[] = [];
  const [x, y] = [editSeconds(before), editSeconds(after)];
  if (x !== y) out.push(`전체 ${sec(x)}초 → ${sec(y)}초`);
  after.cuts.forEach((c, i) => {
    const old = before.cuts.find((p) => p.id === c.id);
    const label = c.texts.find((t) => t.text.trim())?.text || nameOf(c.source);
    if (!old) out.push(`${i + 1}번 장면 추가: ${label}`);
    else if (old.seconds !== c.seconds) out.push(`${i + 1}번 ${label}: ${sec(old.seconds)}초 → ${sec(c.seconds)}초`);
    else if (old.source !== c.source || old.from !== c.from) out.push(`${i + 1}번 장면 교체: ${nameOf(c.source)}`);
    else if (old.texts.length === c.texts.length) c.texts.forEach((t, n) => t.text !== old.texts[n].text && out.push(`${i + 1}번 자막: ${old.texts[n].text} → ${t.text}`));
    else out.push(`${i + 1}번 ${label}: 자막 ${old.texts.length}개 → ${c.texts.length}개`);
  });
  for (const l of after.lines ?? []) {
    const old = before.lines?.find((o) => o.id === l.id);
    if (!old) out.push(`자막 추가: ${l.text}`);
    else if (old.text !== l.text) out.push(`자막: ${old.text} → ${l.text}`);
    else if (old.start !== l.start || old.seconds !== l.seconds) out.push(`자막 “${l.text}” 시각: ${sec(l.start)}~${sec(l.start + l.seconds)}초`);
  }
  for (const l of before.lines ?? []) if (!after.lines?.some((o) => o.id === l.id)) out.push(`자막 제외: ${l.text}`);
  if (JSON.stringify(before.overs ?? []) !== JSON.stringify(after.overs ?? [])) out.push(`덮는 화면 ${before.overs?.length ?? 0}개 → ${after.overs?.length ?? 0}개`);
  if (JSON.stringify(before.sounds ?? []) !== JSON.stringify(after.sounds ?? [])) out.push("소리 변경");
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
    cuts[i - 1].seconds = Math.max(0.5, onFrame(cuts[i - 1].seconds + by));
  }
  return { ...e, cuts };
}
