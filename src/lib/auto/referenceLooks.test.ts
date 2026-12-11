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
  it("세리프 화보는 영어 한 단어가 있으면 그 철자로, 없으면 한글 명조 제목", () => {
    expect(WORD_LOOKS.has("serif")).toBe(true);
    expect(referenceDesign("serif", { ...ctx, word: "GLOW" }).join("\n")).toContain(
      'spelled exactly "GLOW"',
    );
    expect(referenceDesign("serif", ctx).join("\n")).toMatch(/Korean serif/);
  });
  it("인쇄 느낌 기법만 입자", () => {
    expect(grainFor("riso")).toBeGreaterThan(0);
    expect(grainFor("mono")).toBeGreaterThan(0);
    expect(grainFor("serif")).toBe(0);
  });
  it("질감 접사·격자처럼 사장님 사진을 그대로 쓰기 어려운 기법은 사진 기법에서 뺌 (큰 날짜는 2026-11-24부터 배경 사진이 있어 넣음)", () => {
    for (const l of ["macro", "bodycrop", "riso"] as const) expect(PHOTO_LOOKS, l).not.toContain(l);
    for (const l of ["serif", "darktable", "glyph", "datebig"] as const)
      expect(PHOTO_LOOKS, l).toContain(l);
  });
});

describe("레퍼런스 기법 + 업종 규칙", () => {
  const base = {
    texts: ["수분 진정 관리", "59,000원", "라온 에스테틱"],
    art: "collage" as const,
    subject: "a woman receiving a calm facial",
    industry: "skin care studio",
    aspect: "3:4" as const,
    price: "59,000원",
  };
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
  // 2026-12-04 대표 "에스테틱도 열자, 레퍼런스 참고해서 디자인 세트 세팅해"
  it("에스테틱 세트: 주인공은 짜임이 정하고, 가격 줄은 이름·가격 짝으로, 안내 상황이어도 짜임 속 인물은 그린다", () => {
    const est = {
      ...base,
      subject: "skincare serum bottles",
      industryId: "skin" as const,
      items: [
        { name: "수분 관리", price: "70,000원" },
        { name: "탄력 관리", price: "90,000원" },
      ],
    };
    const price = fullPrompt({
      ...est,
      look: "estprice",
      situation: { id: "skin-price", label: "관리 가격표", hero: "info" },
    });
    expect(price).toContain('"수분 관리" "70,000원"; "탄력 관리" "90,000원"');
    expect(price).not.toMatch(/serum bottles/);
    expect(price).toMatch(/No other people/);
    // 영문 제목은 얼굴 클로즈업 · 가격표 둘만, 정해 둔 말로 (2026-12-04 대표 승인)
    expect(price).toContain(`the words "Price List"`);
    expect(fullPrompt({ ...est, look: "estface", texts: ["겨울 수분 관리"] })).toContain(
      `"Winter Beauty Care"`,
    );
    expect(fullPrompt({ ...est, look: "estcard" })).toMatch(
      /Short English decoration words are not allowed/,
    );
    expect(fullPrompt({ ...est, look: "eststill" })).toMatch(/No people, not even blurred/);
  });
  // 2026-11-24 사용자 "난 이런 퀄리티를 원하는 게 아니야" → 헬스장·피부 레퍼런스 짜임의 상업 레이아웃
  it("상업 레이아웃: 헬스장은 큰 글자 앞 사람·질감 제목, 필라테스·피부는 밝게, 연락처 띠·구역 이름 허용, 번호 금지", () => {
    const gymBase = {
      texts: ["새해 회원권 안내", "회원권 3개월", "159,000원", "단단 피트니스", "02-000-0000"],
      art: "collage" as const,
      subject: "",
      industry: "gym",
      aspect: "3:4" as const,
      industryId: "fitness" as const,
    };
    const hero = fullPrompt({ ...gymBase, look: "promohero" });
    expect(hero).toMatch(/text behind the subject/);
    expect(hero).toMatch(/grunge or brushed-metal/);
    expect(hero).toMatch(/never step numbers/);
    expect(hero).toMatch(/phone number large with a small phone icon/);
    expect(hero).toMatch(/section labels without numbers/);
    expect(hero).not.toMatch(/about four to six text lines/);
    // 업종 설명에는 늘 pilates·yoga 가 들어 있으니(헬스·필라테스·요가) 사장님 글로만 가른다 (2026-11-24 헬스 시험)
    expect(
      fullPrompt({ ...gymBase, industry: "fitness, pilates and yoga center", look: "promohero" }),
    ).toMatch(/text behind the subject/);
    const pilates = fullPrompt({
      ...gymBase,
      texts: [...gymBase.texts, "숨결 필라테스"],
      look: "promohero",
    });
    expect(pilates).not.toMatch(/text behind the subject/);
    expect(pilates).toMatch(/pilates or yoga pose/);
    // 상업 레이아웃은 분석의 주인공 설명(빈 헬스장 등) 대신 레이아웃이 정한 사람
    expect(
      fullPrompt({ ...gymBase, subject: "a modern gym interior", look: "promoband" }),
    ).not.toMatch(/The product \(hero\)/);
    expect(
      fullPrompt({
        ...gymBase,
        look: "promohero",
        items: [
          { name: "회원권 3개월", price: "159,000원" },
          { name: "회원권 6개월", price: "279,000원" },
        ],
      }),
    ).toContain('"회원권 6개월" "279,000원"');
    const skin = fullPrompt({
      ...base,
      look: "promolist",
      industryId: "skin",
      items: [
        { name: "수분 진정 관리", price: "59,000원" },
        { name: "각질 정돈 케어", price: "45,000원" },
        { name: "탄력 리프팅 관리", price: "89,000원" },
      ],
    });
    expect(skin).toMatch(/three equal columns/);
    expect(skin).toContain('"탄력 리프팅 관리" "89,000원"');
    expect(skin).toMatch(/small checkbox icon/);
    expect(fullPrompt({ ...base, look: "minimal", industryId: "skin" })).not.toMatch(
      /section labels/,
    );
  });
  // 2026-11-24 사용자 "코드 디자인은 빼고 모든 업종 전체 렌더" + 피부·헬스 프로모션 포스터 레퍼런스 (짜임만)
  it("정보 패널: 업종 주인공 · 가격 줄 · 업종별 패널 재질, 네~여섯 줄 규칙은 빼고", () => {
    const items = [
      { name: "수분 진정 관리", price: "59,000원" },
      { name: "탄력 리프팅 관리", price: "89,000원" },
    ];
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
    expect(
      referenceDesign("infopanel", { ...ctx, items: items.slice(0, 1) }).join("\n"),
    ).not.toContain("수분 진정 관리");
  });
});
