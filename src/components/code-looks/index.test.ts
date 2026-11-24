import { describe, expect, it } from "vitest";
import { ALL_CUSTOMER_LOOKS, CODE_LOOKS, LOOK_INFO, isCodeLook, isCustomerLook, lookChoices } from "@/components/auto-banner/fullEngine";
import { SITUATIONS, situationById } from "@/components/auto-banner/situations";
import { CODE_COMPOSE, codeExportWidth, codeInput, codeSize, composeCode } from "./index";
import { CODE_PALETTES, codePalette } from "./palettes";

// 2026-11-22 코드 템플릿 (가격 카드 · 글 안내판 · 기장 가격표): 결과 칸 하나로, 서버로는 보내지 않는다
describe("코드 템플릿 연결", () => {
  it("코드 템플릿은 손님 디자인이지만 서버(그림 AI)로 보내는 목록에는 없다", () => {
    for (const l of CODE_LOOKS) {
      expect(isCodeLook(l)).toBe(true);
      expect(isCustomerLook(l), l).toBe(true);
      expect(ALL_CUSTOMER_LOOKS as readonly string[]).not.toContain(l);
      expect(LOOK_INFO[l].name, l).toBeTruthy();
      expect(CODE_COMPOSE[l], l).toBeTypeOf("function");
    }
    expect(isCodeLook("studio")).toBe(false);
  });
  it("업종별: 가격 카드는 할인·회원권 업종, 기장 가격표는 헤어만, 글 안내판은 병원 빼고 모두", () => {
    expect(lookChoices("hair", undefined)).toContain("lengthguide");
    expect(lookChoices("skin", undefined)).not.toContain("lengthguide");
    expect(lookChoices("food", undefined)).not.toContain("pricetier");
    for (const i of ["skin", "nail", "hair", "food", "cafe", "fitness", "academy", "store", "etc"] as const) expect(lookChoices(i, undefined), i).toContain("notice");
    expect(lookChoices("clinic", undefined)).not.toContain("notice");
  });
  it("휴무 안내 두 장은 글 안내판(코드) + 큰 날짜, 헤어 가격표는 기장 가격표가 맨 앞", () => {
    for (const s of SITUATIONS.filter((x) => x.id.endsWith("-holiday") && x.industry !== "clinic")) expect(s.looks.slice(0, 2), s.id).toEqual(["notice", "datebig"]);
    expect(situationById("hair-price")?.looks[0]).toBe("lengthguide");
    expect(situationById("skin-welcome")?.looks[0]).toBe("pricetier");
  });
  it("크기·색·입력", () => {
    expect(codeSize("3:4")).toMatchObject({ width: 1080, height: 1440 });
    expect(codeExportWidth(codeSize("3:4"))).toBe(1536);
    expect(codeExportWidth(codeSize("16:9"))).toBe(2048);
    for (const [ind, list] of Object.entries(CODE_PALETTES)) expect(list.length, ind).toBeGreaterThan(0);
    expect(codePalette("skin", 1)).toBe(CODE_PALETTES.skin[1]);
    expect(codePalette("skin", 4)).toBe(CODE_PALETTES.skin[1]);
    expect(codePalette("", 0)).toBe(CODE_PALETTES.etc[0]);
    const d = { shop: "결헤어", label: "", headline: "가격표", points: "", price: "", was: "" };
    const p = codeInput(d, [{ name: "셋팅펌", price: "120,000~" }], { lines: ["기장·숱에 따라 달라질 수 있어요"], period: "", phone: "02-123-4567", address: "", extras: { lengths: "어깨 아래 +10,000" } }, "hair", 0);
    expect(p).toMatchObject({ shop: "결헤어", headline: "가격표", phone: "02-123-4567", extras: { lengths: "어깨 아래 +10,000" } });
    const item = composeCode("notice", p, "3:4");
    expect(item.size.width).toBe(1080);
    expect(item.layers.length).toBeGreaterThan(2);
  });
});
