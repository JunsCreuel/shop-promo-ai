import { describe, expect, it } from "vitest";
import { RESEARCH_LOOKS, PHOTO_LOOKS } from "@/components/admin/fullDraft";
import { EXTRA_LOOKS } from "@/components/auto-banner/fullEngine";
import { OWN_FRAMING, WORD_LOOKS, isReferenceLook, referenceDesign } from "./referenceLooks";
import { FREE_LOOKS, fullPrompt, grainFor } from "./fullRender";

// 2026-11-22 사용자 "레퍼런스를 하나하나 읽고 디자인 기법을 정리해서 포스터 디자인을 더 다양하게" (docs/design/reference-techniques.md)
const q = (t: string) => `"${t}"`;
const ctx = { aspect: "3:4" as const, word: "", items: [], q };

describe("레퍼런스 기법 그림 지시", () => {
  it("손님이 고르는 레퍼런스 기법마다 지시문이 있고, 새 엔진(전체 렌더)으로 그린다", () => {
    for (const l of EXTRA_LOOKS) {
      expect(isReferenceLook(l), l).toBe(true);
      expect(FREE_LOOKS, l).toContain(l);
      const lines = referenceDesign(l, ctx).join("\n");
      expect(lines, l).toMatch(/^Technique: /);
      expect(lines, l).toMatch(/never text/);
    }
    expect([...RESEARCH_LOOKS].sort()).toEqual([...EXTRA_LOOKS].sort());
  });
  it("격자 카탈로그: 칸마다 이름·가격을 그대로, 칸 수에 맞는 격자", () => {
    const items = [{ name: "레드 체크", price: "55,000원" }, { name: "누드 그라데이션", price: "45,000원" }, { name: "진주 포인트", price: "55,000원" }, { name: "글리터", price: "60,000원" }];
    const four = referenceDesign("artgrid", { ...ctx, items }).join("\n");
    expect(four).toMatch(/two rows of two/);
    expect(four).toContain('cell 1 = "레드 체크" with "55,000원"');
    expect(four).toContain('cell 4 = "글리터" with "60,000원"');
    expect(referenceDesign("artgrid", { ...ctx, items: items.slice(0, 3) }).join("\n")).toMatch(/one row of three/);
    // 칸이 없으면 가격을 지어내지 않는다
    expect(referenceDesign("artgrid", ctx).join("\n")).toMatch(/No captions under the cells/);
  });
  it("세리프 화보는 영어 한 단어가 있으면 그 철자로, 없으면 한글 명조 제목", () => {
    expect(WORD_LOOKS.has("serif")).toBe(true);
    expect(referenceDesign("serif", { ...ctx, word: "GLOW" }).join("\n")).toContain('spelled exactly "GLOW"');
    expect(referenceDesign("serif", ctx).join("\n")).toMatch(/Korean serif/);
  });
  it("인쇄 느낌 기법만 입자", () => {
    expect(grainFor("riso")).toBeGreaterThan(0);
    expect(grainFor("mono")).toBeGreaterThan(0);
    expect(grainFor("serif")).toBe(0);
  });
  it("질감 접사·격자처럼 사장님 사진을 그대로 쓰기 어려운 기법은 사진 기법에서 뺌 (큰 날짜는 2026-11-24부터 배경 사진이 있어 넣음)", () => {
    for (const l of ["macro", "bodycrop", "riso", "artgrid"] as const) expect(PHOTO_LOOKS, l).not.toContain(l);
    for (const l of ["serif", "darktable", "glyph", "datebig"] as const) expect(PHOTO_LOOKS, l).toContain(l);
  });
});

describe("레퍼런스 기법 + 업종 규칙", () => {
  const base = { texts: ["수분 진정 관리", "59,000원", "라온 에스테틱"], art: "collage" as const, subject: "a woman receiving a calm facial", industry: "skin care studio", aspect: "3:4" as const, price: "59,000원" };
  it("구도를 기법이 정하면 업종 주인공·사진 방향 줄을 넣지 않는다 (예: 질감 접사인데 '얼굴 35~45%'가 덮지 않게)", () => {
    expect(OWN_FRAMING.has("macro")).toBe(true);
    const macro = fullPrompt({ ...base, look: "macro", industryId: "skin" });
    expect(macro).toMatch(/texture macro/);
    expect(macro).not.toMatch(/Hero for a skin-care studio/);
    expect(macro).toMatch(/Color palette for this industry/);
    const serif = fullPrompt({ ...base, look: "serif", industryId: "skin", bigWord: "GLOW" });
    expect(serif).toMatch(/Hero for a skin-care studio/);
    expect(serif).toContain('"GLOW"');
  });
  // 2026-11-24 사용자 "큰 날짜도 배경 사진이 있어야지"
  it("큰 날짜는 배경 사진 위에 날짜, 평면 그림·사진 금지 줄은 없고, 가격을 한 번 더 키우지 않는다", () => {
    const p = fullPrompt({ ...base, look: "datebig", industryId: "skin" });
    expect(p).toMatch(/big date over a photo/);
    expect(p).toMatch(/The product \(hero\)/);
    expect(p).not.toMatch(/No photographs/);
    expect(p).toMatch(/Never enlarge a price/);
  });
  it("격자 카탈로그 칸이 지시문에", () => {
    const p = fullPrompt({ ...base, look: "artgrid", industryId: "nail", items: [{ name: "레드 체크", price: "55,000원" }, { name: "글리터", price: "60,000원" }] });
    expect(p).toContain('cell 2 = "글리터" with "60,000원"');
  });
  // 2026-11-24 사용자 "코드 디자인은 빼고 모든 업종 전체 렌더" + 피부·헬스 프로모션 포스터 레퍼런스 (짜임만)
  it("정보 패널: 업종 주인공 · 가격 줄 · 업종별 패널 재질, 네~여섯 줄 규칙은 빼고", () => {
    const items = [{ name: "수분 진정 관리", price: "59,000원" }, { name: "탄력 리프팅 관리", price: "89,000원" }];
    const skin = fullPrompt({ ...base, look: "infopanel", industryId: "skin", items });
    expect(skin).toMatch(/promotion info board/);
    expect(skin).toMatch(/a model's face, neck and bare shoulders/);
    expect(skin).not.toMatch(/Hero for a skin-care studio/);
    expect(skin).toContain('"탄력 리프팅 관리" "89,000원"');
    expect(skin).toMatch(/translucent frosted white/);
    expect(skin).not.toMatch(/about four to six text lines/);
    const gym = referenceDesign("infopanel", { ...ctx, industry: "fitness" }).join("\n");
    expect(gym).toMatch(/diagonal line/);
    expect(gym).toMatch(/extra-bold italic/);
    // 줄이 하나뿐이면 가격 줄을 지어내지 않는다
    expect(referenceDesign("infopanel", { ...ctx, items: items.slice(0, 1) }).join("\n")).not.toContain("수분 진정 관리");
  });
});
