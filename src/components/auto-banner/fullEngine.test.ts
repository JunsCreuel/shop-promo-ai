import { describe, expect, it } from "vitest";
import { DRAFT_PALETTES, draftTexts, layoutDraft } from "@/components/admin/fullDraft";
import { EMPTY_SHOP } from "./options";
import { ownCopy, EMPTY_OWN } from "./brief";
import { existsSync } from "node:fs";
import { CUSTOMER_LOOKS, INDUSTRY_LOOK_REFS, LOOK_INFO, draftFrom, isFullSize, lookImage, slotLooks } from "./fullEngine";

/** 새 엔진 손님 화면 연결 (2026-11-19) */
describe("기법 채우기", () => {
  it("안 고르면 넷 1장씩, 무료 체험(2장)은 매거진 커버 + 감성 사진", () => {
    expect(slotLooks([], 4)).toEqual([...CUSTOMER_LOOKS]);
    expect(slotLooks([], 2)).toEqual(["studio", "free"]);
  });
  it("고른 게 장수보다 적으면 돌아가며 채운다", () => {
    expect(slotLooks(["studio"], 4)).toEqual(["studio", "studio", "studio", "studio"]);
    expect(slotLooks(["now", "real"], 4)).toEqual(["now", "real", "now", "real"]);
  });
  it("새 엔진 상품은 포스터 A2 · SNS 피드만", () => {
    expect(isFullSize("a2")).toBe(true);
    expect(isFullSize("sns")).toBe(true);
    expect(isFullSize("xbanner")).toBe(false);
  });
});

describe("밑그림 글", () => {
  const shop = { ...EMPTY_SHOP, name: "오후 세시 카페", benefit: "첫 방문 20% 할인", menus: [{ name: "생딸기 라떼", price: "6500" }] };
  it("자동 생성: 머리글은 한국어 tag (영문 label 은 글자 검사가 못 읽어 쓰지 않음), 가격은 첫 메뉴 가격", () => {
    const d = draftFrom(shop, { label: "WINTER MENU", tag: "겨울 시즌 메뉴", titles: ["생딸기\\n라떼"], subs: [], points: ["논산 딸기 사용", "12월 한정 판매", "셋째"] }, "생딸기\\n라떼");
    expect(d).toEqual({ shop: "오후 세시 카페", label: "겨울 시즌 메뉴", headline: "생딸기\n라떼", points: "논산 딸기 사용\n12월 한정 판매", price: "6,500원", was: "" });
  });
  it("직접 넣기: 적은 머리글 그대로, 메뉴 가격이 없으면 혜택", () => {
    const copy = ownCopy({ ...EMPTY_OWN, label: "이달의 이벤트", title: "첫 방문 혜택" });
    const d = draftFrom({ ...shop, menus: [] }, copy, copy.titles[0]);
    expect(d.label).toBe("이달의 이벤트");
    expect(d.price).toBe("첫 방문 20% 할인");
  });
  it("포스터 3:4 밑그림은 가격이 비어도 그릴 수 있고 글이 화면 안에 있다", () => {
    const d = draftFrom({ ...shop, menus: [], benefit: "" }, ownCopy({ ...EMPTY_OWN, title: "가을 신메뉴" }), "가을 신메뉴");
    const out = layoutDraft(d, "3:4", DRAFT_PALETTES.berry, (t, size) => t.length * size * 0.9, "right");
    expect(out).toMatchObject({ width: 1080, height: 1440 });
    for (const op of out.ops) if (op.kind === "text") expect(op.y).toBeLessThanOrEqual(1440);
    expect(draftTexts(d)).not.toContain("");
  });
});

/**
 * 업종별 레퍼런스 (2026-11-20 테스터 의견 "업종을 고르면 디자인을 고를 때 그 업종에서 쓴 레퍼런스가 보여야 하고 싶은 생각이 든다"):
 * 고른 업종의 그 기법 레퍼런스가 있으면 그것, 없으면 기본 레퍼런스.
 */
describe("업종별 레퍼런스", () => {
  it("있으면 업종 것, 없거나 업종을 안 골랐으면 기본", () => {
    expect(lookImage("now", "cafe")).toBe("/create/looks/cafe/now.webp");
    expect(lookImage("now", "")).toBe(LOOK_INFO.now.img);
    const missing = CUSTOMER_LOOKS.find((l) => !INDUSTRY_LOOK_REFS.clinic?.includes(l));
    if (missing) expect(lookImage(missing, "clinic")).toBe(LOOK_INFO[missing].img);
  });

  it("목록에 적힌 레퍼런스 그림은 모두 실제 파일이 있다", () => {
    for (const [industry, looks] of Object.entries(INDUSTRY_LOOK_REFS)) {
      for (const look of looks ?? []) expect(existsSync(`public/create/looks/${industry}/${look}.webp`), `${industry}/${look}`).toBe(true);
    }
  });
});
