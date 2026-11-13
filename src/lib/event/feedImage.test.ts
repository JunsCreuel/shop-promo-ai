import { describe, expect, it } from "vitest";
import { FEED_PAD, FEED_PALETTES, FEED_SIZE, feedFileName, feedTexts, feedTextsMatch, layoutFeedImage, paletteFor, splitHeadline, type Measure, type TextOp } from "./feedImage";
import { EVENT_FIXTURES, FIXTURE_TODAY } from "./fixtures";
import { feedImagePrompt } from "./prompts/ko";
import { buildFacts, validateEventForm, type EventFacts } from "./schema";

/** 브라우저 없이 쓰는 어림 글자 폭: 한글 1em(조금 좁게), 숫자·영문 0.6em, 띄어쓰기·쉼표 0.3em. 실제보다 넓게 잡아 넘침을 더 잘 찾게 함 */
const measure: Measure = (text, size, weight) => {
  let w = 0;
  for (const ch of text) {
    if (/[가-힣ㄱ-ㅎ]/.test(ch)) w += 0.98;
    else if (/[\s,.·()~]/.test(ch)) w += 0.32;
    else w += 0.62;
  }
  return w * size * (weight >= 700 ? 1.03 : 1);
};

function factsOf(id: string): EventFacts {
  const fx = EVENT_FIXTURES.find((f) => f.id === id)!;
  const r = validateEventForm({ store: fx.store, event: fx.event }, FIXTURE_TODAY);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return buildFacts(r.store, r.event);
}

const HEADLINES = ["피부가 쉬는 시간", "첫방문고객만을위한특별관리", "겨울 피부 준비", "속당김까지 촉촉하게 채워요"];

function boxes(ops: TextOp[]) {
  return ops.map((o) => {
    const left = o.align === "left" ? o.x : o.x - o.width;
    return { o, left, right: left + o.width, top: o.y, bottom: o.y + o.size * 1.15 };
  });
}

describe("피드 이미지 배치 (③-2)", () => {
  const cases = EVENT_FIXTURES.flatMap((fx) => HEADLINES.map((h) => [fx.id, h] as const));

  it.each(cases)("%s / %s: 글자가 여백 안에 있고 서로 겹치지 않는다", (id, headline) => {
    const facts = factsOf(id);
    const layout = layoutFeedImage({ facts, headline, palette: FEED_PALETTES[0], measure });
    const texts = layout.ops.filter((o): o is TextOp => o.kind === "text");
    const bs = boxes(texts);
    for (const b of bs) {
      expect(b.left, b.o.text).toBeGreaterThanOrEqual(FEED_PAD - 0.5);
      expect(b.right, b.o.text).toBeLessThanOrEqual(FEED_SIZE.width - FEED_PAD + 0.5);
      expect(b.top, b.o.text).toBeGreaterThanOrEqual(FEED_PAD - 0.5);
      expect(b.bottom, b.o.text).toBeLessThanOrEqual(FEED_SIZE.height - FEED_PAD + 8);
    }
    for (let i = 0; i < bs.length; i++)
      for (let j = i + 1; j < bs.length; j++) {
        const a = bs[i];
        const b = bs[j];
        const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom - 2 && b.top < a.bottom - 2;
        expect(overlap, `${a.o.text} ↔ ${b.o.text}`).toBe(false);
      }
  });

  it.each(EVENT_FIXTURES.map((f) => f.id))("%s: 가격·기간·가게 이름은 입력값 표기 그대로 들어간다", (id) => {
    const facts = factsOf(id);
    const texts = layoutFeedImage({ facts, headline: HEADLINES[0], palette: FEED_PALETTES[1], measure })
      .ops.filter((o): o is TextOp => o.kind === "text")
      .map((o) => o.text);
    expect(texts).toContain(facts.storeName);
    expect(texts).toContain(facts.period);
    for (const t of facts.treatments) {
      expect(texts).toContain(t.eventPrice);
      expect(texts).toContain(t.name);
    }
  });

  it("시술 3개 + 긴 이름이어도 넘치지 않는다", () => {
    const base = factsOf(EVENT_FIXTURES[0].id);
    const long = "가".repeat(30);
    const facts: EventFacts = {
      ...base,
      storeName: "아주긴가게이름이들어가도잘보이는에스테틱앤스파청담본점",
      treatments: [0, 1, 2].map((i) => ({ ...base.treatments[0], name: `${long}${i}`, regularPrice: "1,200,000원", eventPrice: "990,000원", discount: "18%" })),
    };
    const layout = layoutFeedImage({ facts, headline: "첫방문고객만을위한특별관리", palette: FEED_PALETTES[2], measure });
    for (const b of boxes(layout.ops.filter((o): o is TextOp => o.kind === "text"))) {
      expect(b.right).toBeLessThanOrEqual(FEED_SIZE.width - FEED_PAD + 0.5);
      expect(b.top).toBeGreaterThanOrEqual(FEED_PAD - 0.5);
      expect(b.bottom).toBeLessThanOrEqual(FEED_SIZE.height - FEED_PAD + 8);
    }
    // 행사가는 자르지 않는다
    const texts = layout.ops.filter((o): o is TextOp => o.kind === "text").map((o) => o.text);
    expect(texts.filter((t) => t === "990,000원")).toHaveLength(3);
  });

  it("큰 문구는 두 줄 이하로 나눈다", () => {
    expect(splitHeadline("피부가 쉬는 시간", measure, 148, 888).length).toBeLessThanOrEqual(2);
    expect(splitHeadline("첫방문고객만을위한특별관리", measure, 148, 888)).toHaveLength(2);
    expect(splitHeadline("겨울 준비", measure, 148, 888)).toEqual(["겨울 준비"]);
  });

  it("같은 행사는 늘 같은 색, 파일 이름에 쓸 수 없는 글자는 바꾼다", () => {
    expect(paletteFor("ev-1").id).toBe(paletteFor("ev-1").id);
    expect(new Set(["a", "b", "c", "d", "e", "f", "g"].map((s) => paletteFor(s).id)).size).toBeGreaterThan(1);
    expect(feedFileName('라온/에스테틱 "용호"')).toBe("라온_에스테틱_용호__인스타피드.png");
  });
});

describe("마무리 렌더 글자 대조 (③-2 A)", () => {
  const facts = factsOf(EVENT_FIXTURES[0].id);
  const expected = feedTexts(facts, "피부가 쉬는 시간");

  it("넣은 글이 모두 있으면 통과 (띄어쓰기·줄 나눔은 안 봄)", () => {
    const seen = expected.flatMap((t) => (t === "피부가 쉬는 시간" ? ["피부가", "쉬는시간"] : [t]));
    expect(feedTextsMatch(expected, seen).ok).toBe(true);
  });

  it("행사가가 다르게 그려지면 실패", () => {
    const seen = expected.map((t) => (t === facts.treatments[0].eventPrice ? "38,000원" : t));
    const r = feedTextsMatch(expected, seen);
    expect(r.ok).toBe(false);
    expect(r.missing).toContain(facts.treatments[0].eventPrice);
  });

  it("넣지 않은 숫자(지어낸 할인율 등)가 생기면 실패", () => {
    const r = feedTextsMatch(expected, [...expected, "오늘만 50% 추가"]);
    expect(r.ok).toBe(false);
    expect(r.extraNumbers).toEqual(["50"]);
  });

  it("지시문에 넣을 글이 그대로 들어가고 사람 금지가 있다", () => {
    const p = feedImagePrompt(expected);
    for (const t of expected) expect(p).toContain(`"${t}"`);
    expect(p).toMatch(/no people/i);
    expect(p).toMatch(/no salon interior/i);
  });
});
