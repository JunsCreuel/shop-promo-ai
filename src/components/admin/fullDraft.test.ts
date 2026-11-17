import { describe, expect, it } from "vitest";
import { DRAFT_PALETTES, DRAFT_SIZES, draftMissing, draftTexts, layoutDraft, type DraftInput } from "./fullDraft";

/** 전체 렌더 시험의 밑그림: 글 목록(대조용)과 배치가 화면 안에 들어가는지 */
const base: DraftInput = { shop: "라온 베이커리", label: "매일 아침 8시", headline: "갓 구운\n소금빵", points: "프랑스산 버터\n하루 60개 한정", price: "3,500원", was: "4,200원" };
// 글자 수 × 크기로 어림 (한글 한 글자 ≈ 크기만큼)
const measure = (t: string, size: number) => Array.from(t).length * size * 0.95;

describe("전체 렌더 밑그림", () => {
  it("대조할 글 목록은 밑그림에 그리는 글 전부, 빈 칸은 뺀다", () => {
    expect(draftTexts(base)).toEqual(["매일 아침 8시", "갓 구운", "소금빵", "프랑스산 버터", "하루 60개 한정", "4,200원", "3,500원", "라온 베이커리"]);
    expect(draftTexts({ ...base, label: " ", was: "", points: "" })).toEqual(["갓 구운", "소금빵", "3,500원", "라온 베이커리"]);
  });

  it("제목은 두 줄, 특징은 두 줄까지만", () => {
    const t = draftTexts({ ...base, headline: "하나\n둘\n셋", points: "가\n나\n다" });
    expect(t).not.toContain("셋");
    expect(t).not.toContain("다");
  });

  it("가게 이름·큰 제목·가격이 없으면 알려 준다", () => {
    expect(draftMissing(base)).toEqual([]);
    expect(draftMissing({ ...base, shop: "", headline: "\n", price: " " })).toEqual(["가게 이름", "큰 제목", "가격"]);
  });

  it.each(["1:1", "4:5"] as const)("%s: 그린 글이 목록과 같고 모두 화면 안에 있다", (aspect) => {
    const long: DraftInput = { ...base, headline: "가을맞이 수분 충전 이벤트\n첫 방문 손님 한정", shop: "라온 에스테틱 해운대점", price: "150,000원", was: "190,000원" };
    for (const d of [base, long]) {
      const { width, height, ops } = layoutDraft(d, aspect, DRAFT_PALETTES.cream, measure);
      expect({ width, height }).toEqual(DRAFT_SIZES[aspect]);
      const texts = ops.flatMap((o) => (o.kind === "text" ? [o] : []));
      expect(texts.map((o) => o.text).sort()).toEqual(draftTexts(d).sort());
      for (const o of texts) {
        const w = measure(o.text, o.size);
        const left = o.align === "right" ? o.x - w : o.x;
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + w).toBeLessThanOrEqual(width);
        expect(o.y - o.size / 2).toBeGreaterThanOrEqual(0);
        expect(o.y + o.size / 2).toBeLessThanOrEqual(height);
      }
    }
  });

  it("정가에만 가운데 줄을 긋는다", () => {
    const { ops } = layoutDraft(base, "1:1", DRAFT_PALETTES.cream, measure);
    const struck = ops.flatMap((o) => (o.kind === "text" && o.strike ? [o.text] : []));
    expect(struck).toEqual(["4,200원"]);
  });
});
