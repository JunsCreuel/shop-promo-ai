import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { orderBrief, parseDesign, posterPrompt, POSTER_REFS, type PosterOrder } from "./posterDirector";
import { OG_FONTS } from "./ogFont";

const ORDER: PosterOrder = { industryId: "food", aspect: "3:4", headline: "수제 등심\n돈까스", label: "평일 런치", points: ["우동 포함"], price: "10,900원", was: "13,000원", shop: "솔담 돈까스", wish: "" };
const DESIGN = { font: "gmarket", headlineLines: ["수제", "등심 돈까스"], composition: "dark-close", hero: "a pork cutlet", layout: "headline top left", sizes: "headline > price", palette: ["black", "yellow"], device: "a price block", bodyType: "bold sans", avoid: ["steam"] };

describe("기초 시안 설계서", () => {
  it("제목을 다르게 나누는 것은 되고, 글자를 바꾸면 버린다", () => {
    expect(parseDesign(JSON.stringify(DESIGN), ORDER)?.font).toBe("gmarket");
    expect(parseDesign(JSON.stringify({ ...DESIGN, headlineLines: ["수제 안심", "돈까스"] }), ORDER)).toBeNull();
    expect(parseDesign(JSON.stringify({ ...DESIGN, font: "arial" }), ORDER)).toBeNull();
    expect(parseDesign("not json", ORDER)).toBeNull();
  });

  it("빈 칸은 주문 글과 지시문에 나오지 않는다", () => {
    const bare = { ...ORDER, label: "", points: [], price: "", was: "" };
    expect(orderBrief(bare)).not.toMatch(/Label|Detail|Price|wish/i);
    const text = posterPrompt(bare, parseDesign(JSON.stringify(DESIGN), ORDER)!, 0).split("\n").find((l) => l.startsWith("Text"))!;
    expect(text).toBe('Text (Korean, each exactly once, every character exact): headline "수제 등심 돈까스" (in 2 lines, as image 1); shop name "솔담 돈까스". No other text, numbers, logos or English words.');
  });

  it("제목 글자 그림의 번호는 참고 그림 다음", () => {
    const p = posterPrompt(ORDER, parseDesign(JSON.stringify(DESIGN), ORDER)!, 2);
    expect(p).toContain("1 and 2 = layout references");
    expect(p).toContain("3 = the headline lettering");
  });

  it("서버가 읽는 견본 · 글꼴이 저장소에 있고 배포물에 실린다", () => {
    const config = readFileSync("next.config.ts", "utf8");
    const files = [...Object.values(POSTER_REFS).flat().map((f) => `src/lib/auto/posterRefs/${f}`), ...Object.values(OG_FONTS).map((f) => `src/app/fonts/${f}`)];
    for (const f of files) {
      expect(existsSync(f), f).toBe(true);
      expect(config, f).toContain(`"./${f}"`);
    }
    // public/ 파일을 배포물에 따로 실으면 나머지 정적 파일(og.png 등)이 빠진다
    expect(config).not.toContain('"./public/');
  });
});
