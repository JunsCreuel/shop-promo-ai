import { describe, expect, it, vi } from "vitest";
import { cleanPages, type CardPage, type Part } from "./cardPage";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auto/analyze", () => ({ AUTO_MODEL: "m", getClient: () => ({}) }));
const { knownNumbers } = await import("@/lib/auto/cardNewsAgent");

const part = (p: Partial<Part>): Part => ({ kind: "text", text: "", sub: "", items: [], ...p });
const page = (p: Partial<CardPage>): CardPage => ({ tone: "paper", photo: 0, photoAs: "full", place: "top", parts: [], scene: "", ...p });

describe("카드 한 장 정리 (대화로 만든 카드뉴스)", () => {
  it("말하지 않은 숫자가 든 글 · 줄은 빼고, 빈 장은 없앤다", () => {
    const out = cleanPages(
      [
        page({ parts: [part({ kind: "title", text: "니트 3벌을 줄였어요" }), part({ text: "30도 물에 빨았거든요" })] }),
        page({ parts: [part({ kind: "facts", items: [{ a: "가격", b: "18,000원" }, { a: "가격", b: "9,900원" }] })] }),
        page({ parts: [part({ text: "75%가 모르는 사실" })] }),
      ],
      new Set(["18000"]),
      0,
    );
    expect(out).toHaveLength(2);
    expect(out[0].parts.map((x) => x.text)).toEqual(["니트 3벌을 줄였어요"]);
    expect(out[1].parts[0].items).toEqual([{ a: "가격", b: "18,000원" }]);
  });
  it("없는 사진 번호는 사진 없는 장으로, 사진만 있는 장은 남긴다", () => {
    const out = cleanPages([page({ tone: "photo", photo: 5, parts: [part({ text: "안녕" })] }), page({ tone: "photo", photo: 1 }), page({ tone: "paper" })], new Set(), 2);
    expect(out.map((p) => [p.tone, p.photo])).toEqual([["deep", 0], ["photo", 1]]);
  });
  it("같은 사진은 한 장에만, 사용자가 두 장에 넣어 둔 사진은 그대로", () => {
    const two = [page({ tone: "photo", photo: 1, parts: [part({ text: "하나" })] }), page({ tone: "photo", photo: 1, parts: [part({ text: "둘" })] })];
    expect(cleanPages(two, new Set(), 2).map((p) => p.photo)).toEqual([1, 0]);
    expect(cleanPages(two, new Set(), 2, two).map((p) => p.photo)).toEqual([1, 1]);
  });
  it("맞대어 보기는 둘이 다 있어야 남는다", () => {
    expect(cleanPages([page({ parts: [part({ kind: "pair", items: [{ a: "전", b: "구김" }] }), part({ text: "글" })] })], new Set(), 0)[0].parts.map((x) => x.kind)).toEqual(["text"]);
  });
});

describe("사용자가 말한 숫자", () => {
  it("사용자 글 · 되물어 이어 답한 말 · 지금 카드 · 오늘 날짜만", () => {
    const known = knownNumbers(
      [
        { who: "me", text: "국밥 9,000원" },
        { who: "promo", text: "하루 120그릇만 파는 거예요?" },
        { who: "me", text: "네" },
        { who: "promo", text: "손님 85%가 좋아하는 이야기로 풀었어요." },
        { who: "me", text: "좋아요" },
      ],
      [page({ parts: [part({ text: "1998년부터" })] })],
      "2026-12-04",
    );
    expect(["9000", "120", "1998", "2026", "12"].every((n) => known.has(n))).toBe(true);
    expect(known.has("85")).toBe(false);
  });
});
