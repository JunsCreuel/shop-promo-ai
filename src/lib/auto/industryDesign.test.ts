import { describe, expect, it } from "vitest";
import { INDUSTRY_RULE_IDS, industryHasPerson, industryLines } from "./industryDesign";
import { fullPrompt } from "./fullRender";

// 2026-11-22 사용자 "구글 문서에 각 분야에 맞게 어떤 디자인이 나와야 하는지 정리해 뒀잖아, 그걸 프로모에 적용"
describe("업종별 디자인 규칙 → 그림 지시", () => {
  it("규칙이 있는 업종마다 주인공·사진 방향·팔레트·글꼴·AI 티 줄이 나온다", () => {
    expect(INDUSTRY_RULE_IDS).toEqual(expect.arrayContaining(["skin", "nail", "hair", "food", "cafe", "fitness", "store"]));
    for (const id of INDUSTRY_RULE_IDS) {
      const lines = industryLines(id, {}).join("\n");
      expect(lines, id).toMatch(/Hero for/);
      expect(lines, id).toMatch(/Photo direction/);
      expect(lines, id).toMatch(/Color palette/);
      expect(lines, id).toMatch(/Avoid these signs of AI images/);
    }
  });
  it("칸마다 팔레트·사진 방향이 돌아간다 (4칸이 서로 다르게)", () => {
    const pal = (v: number) => industryLines("food", { variant: v }).find((l) => l.startsWith("Color palette"));
    const pho = (v: number) => industryLines("food", { variant: v }).find((l) => l.startsWith("Photo direction"));
    expect(pal(0)).not.toBe(pal(1));
    expect(pal(1)).not.toBe(pal(2));
    expect(pal(0)).toBe(pal(3));
    expect(new Set([0, 1, 2, 3].map(pho)).size).toBe(4);
  });
  // 2026-11-25 실제 자영업자 피드백 "튀김·라멘 국물이 너무 AI 같다"
  const BR = String.fromCharCode(10);
  it("음식: 실제 식당 사진처럼 (김·녹는 치즈를 시키지 않음), 튀김·국물은 메뉴 말로 실사 지시를 더함", () => {
    const all = [0, 1, 2, 3].map((v) => industryLines("food", { variant: v }).join(BR)).join(BR);
    expect(all).toMatch(/real photo taken in this restaurant/);
    expect(all).not.toMatch(/a little (gentle )?steam|melting cheese/);
    expect(all).toMatch(/lacquered|paint-like broth|plastic chashu/);
    const fried = industryLines("food", { hint: "바삭 돈까스 정식 9,000원" }).join(BR);
    expect(fried).toMatch(/Fried food/);
    expect(fried).not.toMatch(/Soup and noodles/);
    const broth = industryLines("food", { hint: "진한 돈코츠 라멘" }).join(BR);
    expect(broth).toMatch(/Soup and noodles/);
    expect(industryLines("food", { hint: "x", subject: "crispy shrimp tempura and udon" }).join(BR)).toMatch(/Fried food[\s\S]*Soup and noodles/);
    // 볶음밥·볶음은 튀김이 아님
    expect(industryLines("food", { hint: "x", subject: "kimchi fried rice and stir-fried pork" }).join(BR)).not.toMatch(/Fried food/);
    // 다른 업종에는 붙지 않음
    expect(industryLines("cafe", { hint: "치킨 라멘" }).join(BR)).not.toMatch(/Fried food|Soup and noodles|real photo taken in this restaurant/);
  });
  it("상황마다 크기 순서", () => {
    expect(industryLines("skin", { situation: "skin-welcome" }).join("\n")).toMatch(/Size order, largest first: the discount rate/);
    expect(industryLines("food", { situation: "food-lunch" }).join("\n")).toMatch(/serving hours/);
    expect(industryLines("food", { situation: "food-holiday" }).join("\n")).not.toMatch(/Size order/);
  });
  it("사장님 사진·사람 소개·정보 안내면 주인공 줄을 넣지 않는다, 의료·업종 없음이면 아무것도 없음", () => {
    for (const o of [{ photo: true }, { person: true }, { info: true }]) {
      const lines = industryLines("hair", o).join("\n");
      expect(lines).not.toMatch(/Hero for/);
      expect(lines).not.toMatch(/Photo direction/);
      expect(lines).toMatch(/Color palette/);
    }
    expect(industryLines("skin", { medical: true })).toEqual([]);
    expect(industryLines("", {})).toEqual([]);
    expect(industryLines("clinic", {})).toEqual([]);
  });
  it("사람이 주인공인 업종은 칸마다 사진 방향에도 사람이 있다 (주인공 줄과 부딪히지 않게)", () => {
    for (const id of INDUSTRY_RULE_IDS.filter(industryHasPerson))
      for (let v = 0; v < 4; v++) expect(industryLines(id, { variant: v }).find((l) => l.startsWith("Photo direction")), `${id} ${v}`).not.toMatch(/no people|no faces|no people's faces/i);
    // 피부 4칸은 구도가 서로 달라야 한다 (실제 사이트에서 4장이 같은 장면)
    const skin = [0, 1, 2, 3].map((v) => industryLines("skin", { variant: v }).join(" "));
    // 2026-11-24 사용자 피부 레퍼런스: 모델 상반신 뷰티 컷이 첫 칸
    expect(skin[0]).toMatch(/beauty portrait/);
    expect(skin[1]).toMatch(/3\/4 profile/);
    expect(skin[2]).toMatch(/from directly above/);
    expect(skin[0]).not.toMatch(/works best/);
    // 피부 팔레트 넷이 칸마다 다르게 (피치 베이지 + 짙은 초록 · 버건디 로즈 더함)
    expect(new Set(skin.map((s) => s.match(/Color palette for this industry: ([^:]+):/)?.[1])).size).toBe(4);
  });
  // 2026-11-24 사용자 헬스장 레퍼런스 6장 "이런 게 헬스장 55,000원짜리 디자인"
  it("헬스·필라테스·요가: 필라테스·요가 말이 있으면 밝고 차분하게, 아니면 헬스장 (어두운 바탕 + 강조색 하나 + 극적인 빛)", () => {
    const gym = industryLines("fitness", { hint: "gym 단단 피트니스 회원권 3개월" }).join("\n");
    expect(gym).toMatch(/Hero for a gym/);
    expect(gym).toMatch(/black and red/);
    expect(gym).toMatch(/never step numbers/);
    const studio = industryLines("fitness", { hint: "pilates studio 숨결 필라테스" }).join("\n");
    expect(studio).toMatch(/pilates or yoga studio/);
    expect(studio).toMatch(/pilates beige/);
    expect(industryLines("fitness", { hint: "요가원" }).join("\n")).toMatch(/pilates or yoga studio/);
    expect(fullPrompt({ texts: ["회원권 할인", "단단 피트니스"], art: "collage", subject: "", industry: "gym", aspect: "3:4", look: "minimal", industryId: "fitness" })).toMatch(/Hero for a gym/);
  });
  it("사람이 주인공인 업종", () => {
    expect(industryHasPerson("skin")).toBe(true);
    expect(industryHasPerson("food")).toBe(false);
    expect(industryHasPerson("")).toBe(false);
  });
});

describe("그림 지시문에 업종 규칙이 붙는다", () => {
  const base = { texts: ["순두부찌개", "9,000원"], art: "collage" as const, subject: "a bowl of soft tofu stew", industry: "korean restaurant", aspect: "3:4" as const, price: "9,000원" };
  it("주문서 업종이 있으면 업종 규칙, 없으면 예전 그대로", () => {
    expect(fullPrompt({ ...base, look: "minimal", industryId: "food" })).toMatch(/Hero for a restaurant/);
    expect(fullPrompt({ ...base, look: "minimal" })).not.toMatch(/Industry rules/);
  });
  it("새 기법 한상 다크·메뉴 라벨 지시문", () => {
    expect(fullPrompt({ ...base, look: "darktable", industryId: "food" })).toMatch(/Korean dark table/);
    expect(fullPrompt({ ...base, look: "callout", industryId: "food" })).toMatch(/callout labels/);
  });
  it("업종 규칙이 사람을 주인공으로 하면 '다른 사람 금지', 음식이면 '사람 금지'", () => {
    expect(fullPrompt({ ...base, industry: "skin care studio", look: "minimal", industryId: "skin" })).toMatch(/No other people/);
    expect(fullPrompt({ ...base, look: "minimal", industryId: "food" })).toMatch(/No people, not even blurred/);
  });
  it("상황 줄(덮어쓰기)이 업종 규칙 뒤에 온다", () => {
    const p = fullPrompt({ ...base, look: "block", industryId: "food", situation: { id: "food-sale", label: "신메뉴 할인", hero: "number" } });
    expect(p.indexOf("Industry rules")).toBeGreaterThan(-1);
    expect(p.indexOf("The offer is the hero")).toBeGreaterThan(p.indexOf("Industry rules"));
    expect(p).toMatch(/Size order, largest first: the sale price/);
  });
});
