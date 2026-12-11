import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRAISE_SAMPLES, SENTENCE_SAMPLES, sampleImage } from "./sampleCopy";
import { CHAT_GOODS, STARTER_GOODS, goodPreviews, goodThumb } from "./goods";
import { INDUSTRY_PREFER, briefLooks, lookChoices } from "../fullEngine";
import { situationById } from "../situations";
import { isSentence } from "../posterLine";
import { OUT } from "@/components/landing/story/outputs";
import { GALLERY_TABS, galleryFor } from "@/components/landing/situationExamples";

const good = (id: string) => CHAT_GOODS.find((g) => g.id === id)!;

/** 2026-11-28 대표 결정 ①: 칭찬 줄 있는 견본은 기법을 남기고 그림 자리만 짜임 그림, 상품 칸은 같은 업종의 깨끗한 그림 → 없으면 비율 칸 */
describe("칭찬 줄 있는 견본 (sampleCopy)", () => {
  it("표의 그림은 모두 실제 파일 (경로를 잘못 적으면 거르지 못함)", () => {
    for (const src of Object.keys(PRAISE_SAMPLES))
      expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
  });

  it("디자인 목록: 칭찬 줄 있는 그림은 짜임 그림(null), 깨끗한 그림은 그대로", () => {
    expect(sampleImage("arch", "food")).toBeNull();
    expect(sampleImage("diner", "cafe")).toBeNull();
    expect(sampleImage("minimal", "fitness")).toBeNull();
    // 스티커 배지 음식점 그림은 "새로 나왔어요" 문장이 있어 짜임 그림 (P-026)
    expect(sampleImage("sticker", "food")).toBeNull();
    expect(sampleImage("riso", "cafe")).toBe("/create/looks/cafe/riso.webp");
    expect(sampleImage("infopanel", "fitness")).toBe("/create/looks/fitness/infopanel.webp");
  });

  it("상품 칸: 같은 업종의 깨끗한 그림으로, 없으면 비율 칸(빈 글)", () => {
    // P-021 (2026-11-29) 새 견본으로 원래 그림(한상 다크 · 매거진 커버 · 풀 사진)이 다시 깨끗해짐
    expect(goodThumb(good("a2"), "food")).toBe("/create/looks/food/darktable.webp");
    expect(goodThumb(good("a2"), "cafe")).toBe("/create/looks/cafe/studio.webp");
    expect(goodThumb(good("a2"), "fitness")).toBe("/create/looks/fitness/promolist.webp");
    expect(goodThumb(good("a2"), "")).toBe("/create/looks/food/bleed.webp");
    expect(goodThumb(good("a4"), "food")).toBe("/create/looks/food/retro.webp");
    // 웹배너 = 온라인 판매자 · 이벤트 견본 (업종 상관없음, P-028 E 포스터 디자인팀 30b8ca4)
    // P-028 F 새 틀이 앞: 문양 바탕 · 사진 + 붓글씨 · 할인 크게
    expect(goodThumb(good("web"), "cafe")).toBe("/create/web/motif-wbmotif.webp");
    expect(goodThumb(good("web"), "fitness")).toBe("/create/web/motif-wbmotif.webp");
    expect(goodPreviews("web", "food")).toEqual([
      "/create/web/motif-wbmotif.webp",
      "/create/web/photo-wbphoto.webp",
      "/create/web/sale-wbsale-21x9.webp",
    ]);
    expect(goodThumb(good("sns"), "food")).toBe("");
    expect(goodThumb(good("sns"), "fitness")).toBe("");
    expect(goodThumb(good("sns"), "cafe")).toBe("/create/goods/sns-cafe.webp");
  });
});

/** P-021 (2026-11-29 대표 "디자인 목록 견본 그림 더 채우는 거 진행해줘"): 지금 엔진으로 새로 그린 견본 24장 (가짜 가게, 글자 검사 통과) */
describe("디자인 목록 견본 (P-021)", () => {
  it("열린 업종의 추천 디자인은 모두 깨끗한 견본 — 헬스 모델 크게만 짜임 그림 (두 번 다 탈락)", () => {
    for (const industry of ["food", "cafe", "fitness"] as const)
      for (const look of INDUSTRY_PREFER[industry] ?? []) {
        if (industry === "fitness" && look === "promohero")
          expect(sampleImage(look, industry)).toBeNull();
        else
          expect(sampleImage(look, industry), `${industry}:${look}`).toBe(
            `/create/looks/${industry}/${look}.webp`,
          );
      }
  });
  it("새 견본은 칭찬 줄 표에서 빠지고 디자인 목록에 그림으로 보인다", () => {
    const fresh = {
      food: [
        "bleed",
        "darktable",
        "glyph",
        "brushv",
        "minimal",
        "block",
        "retro",
        "annotate",
        "diner",
        "callout",
      ],
      cafe: ["bleed", "macro", "studio", "serif", "minimal", "block", "arch", "sticker", "callout"],
      fitness: ["bleed", "bodycrop", "mono", "triptych", "block"],
    } as const;
    for (const [industry, looks] of Object.entries(fresh))
      for (const look of looks) {
        const src = `/create/looks/${industry}/${look}.webp`;
        expect(Object.keys(PRAISE_SAMPLES), src).not.toContain(src);
        expect(sampleImage(look, industry as "food"), src).toBe(src);
      }
  });
});

/** 2026-11-28 대표 "웹배너는 웹배너 사이즈에 맞게 나온 디자인이 추천으로" · "블로그 포스팅은 추후" · "카드뉴스 항목 추가" */
describe("웹 광고배너 16:9 · 준비 중 상품", () => {
  it("웹배너는 세로 짜임(세로 붓글씨 · 큰 한 글자)을 고르는 목록과 추천 칸에서 뺀다, 포스터는 그대로", () => {
    expect(lookChoices("food", undefined, "web")).not.toEqual(expect.arrayContaining(["brushv"]));
    expect(lookChoices("food", undefined, "web")).not.toContain("glyph");
    expect(lookChoices("food", undefined, "a2")).toEqual(
      expect.arrayContaining(["brushv", "glyph"]),
    );
    const sit = situationById("food-new");
    expect(briefLooks([], 2, "food", sit, "web")).not.toContain("brushv");
    expect(briefLooks([], 2, "food", sit, "a2")).toEqual(briefLooks([], 2, "food", sit));
    expect(briefLooks(["brushv"], 2, "food", sit, "web")).not.toContain("brushv");
  });

  it("웹배너 견본은 16:9 그림만 (없으면 짜임 그림), 포스터 견본을 쓰지 않는다", () => {
    expect(sampleImage("promohero", "fitness", "web")).toBe("/create/goods/web-fitness.webp");
    expect(sampleImage("infopanel", "fitness", "web")).toBeNull();
    expect(sampleImage("sticker", "food", "web")).toBeNull();
    expect(sampleImage("darktable", "food", "a2")).toBe("/create/looks/food/darktable.webp");
  });

  it("블로그 사진 · 카드뉴스는 준비 중", () => {
    expect(good("blogphoto").soon).toBe(true);
    // 카드뉴스와 하나로 (대표): 이름만 카드뉴스, id cards 그대로
    expect(good("cards")).toMatchObject({ name: "카드뉴스", soon: true });
    expect(CHAT_GOODS.filter((g) => g.name.includes("카드"))).toHaveLength(1);
  });
});

/** P-020 A: 첫 화면 상품 아이콘 미리보기 = 지금 있는 우리 결과물 중 칭찬 줄 없는 것만 (그림 0장) */
describe("상품 아이콘 미리보기 (goodPreviews)", () => {
  it("미리보기 그림은 모두 실제 파일이고 칭찬 줄 표에 없다, 열린 상품은 한 장 이상", () => {
    for (const id of STARTER_GOODS) {
      const imgs = goodPreviews(id, "");
      if (!good(id).soon) expect(imgs.length, id).toBeGreaterThan(0);
      for (const src of imgs) {
        expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
        expect(Object.keys(PRAISE_SAMPLES)).not.toContain(src);
      }
    }
  });
  it("고른 업종 그림이 앞, 업종을 모르면 업종이 섞이게, 최대 3장", () => {
    expect(goodPreviews("a2", "fitness")[0]).toContain("/fitness/");
    expect(goodPreviews("a2", "cafe")[0]).toBe("/create/looks/cafe/bleed.webp");
    // P-021: 포스터는 업종을 고르면 그 업종 견본 3장이 다 찬다
    for (const k of ["food", "cafe", "fitness"] as const)
      expect(
        goodPreviews("a2", k).every((s) => s.includes(`/${k}/`)),
        k,
      ).toBe(true);
    expect(goodPreviews("a2", "").map((s) => s.split("/")[3])).toEqual(["food", "cafe", "fitness"]);
    expect(goodPreviews("a2", "").length).toBeLessThanOrEqual(3);
    expect(goodPreviews("sns45", "cafe")[0]).toBe("/create/goods/sns-cafe.webp");
  });
});

/** P-026 (2026-11-29 대표 "포스터에는 문장을 넣지 마" → 팀장 "문장 든 견본은 미리보기 · 홈에서 빼기"): 그림 속 문장 표에 있는 견본은 어디에도 안 보인다 */
describe("문장 든 견본은 미리보기 금지 (SENTENCE_SAMPLES)", () => {
  const banned = new Set(Object.keys(SENTENCE_SAMPLES));
  const industries = ["", "food", "cafe", "fitness"] as const;
  it("표의 그림은 실제 파일이고, 적힌 줄은 정말 문장이다 (isSentence)", () => {
    for (const [src, line] of Object.entries(SENTENCE_SAMPLES)) {
      expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
      expect(isSentence(line), line).toBe(true);
    }
  });
  it("상품 아이콘 미리보기 · 상품 칸 견본 · 디자인 목록 견본에 없다", () => {
    for (const ind of industries) {
      for (const id of STARTER_GOODS)
        for (const src of goodPreviews(id, ind))
          expect(banned.has(src), `${id} ${ind} ${src}`).toBe(false);
      for (const g of CHAT_GOODS)
        expect(banned.has(goodThumb(g, ind)), `${g.id} ${ind}`).toBe(false);
      for (const look of lookChoices(ind))
        expect(banned.has(sampleImage(look, ind) ?? ""), `${look} ${ind}`).toBe(false);
    }
  });
  it("홈 히어로 · 홈 상황 갤러리에 없다", () => {
    for (const o of Object.values(OUT)) expect(banned.has(o.src), o.src).toBe(false);
    for (const t of GALLERY_TABS)
      for (const g of galleryFor(t.id)) expect(banned.has(g.src), g.src).toBe(false);
  });
  // 2026-11-29 대표 "칭찬 줄 든 견본도 홈에서 같이 빼 줘"
  it("홈 히어로 · 홈 상황 갤러리에 칭찬 줄 견본도 없다, 음식점 · 카페 탭은 그대로 보인다", () => {
    for (const o of [OUT.foodSticker, OUT.cafeCover, OUT.fitnessList])
      expect(Object.keys(PRAISE_SAMPLES), o.src).not.toContain(o.src);
    for (const t of GALLERY_TABS)
      for (const g of galleryFor(t.id))
        expect(Object.keys(PRAISE_SAMPLES), g.src).not.toContain(g.src);
    expect(GALLERY_TABS.map((t) => t.id)).toEqual(expect.arrayContaining(["food", "cafe"]));
    // 대표가 고른 카페 신메뉴 칸 = 예전 매거진 커버 유자 에이드 (2026-11-29)
    expect(galleryFor("cafe")[0]).toMatchObject({
      id: "cafe-new",
      src: "/create/looks/cafe/studio-yuja.webp",
    });
  });
});

/** P-028 (2026-12-01 대표 "개인으로 바꾸고 홍보물 만들기 탭 들어갔을 때 뜨는 레퍼런스들 관계없는 것들은 일단 다 빼") */
describe("개인 탭은 업종 견본 없음", () => {
  it("상품 미리보기 · 상품 칸 · 디자인 목록 모두 비움 (짜임 그림만) — 업종과 상관없는 웹배너 견본만 남음 (P-028 E)", () => {
    for (const id of [...STARTER_GOODS, "cards"])
      if (id !== "web") expect(goodPreviews(id, "", 3, true), id).toEqual([]);
    expect(goodPreviews("web", "", 3, true)).toHaveLength(3);
    for (const g of CHAT_GOODS) if (g.id !== "web") expect(goodThumb(g, "", true), g.id).toBe("");
    expect(
      goodThumb(
        CHAT_GOODS.find((g) => g.id === "web")!,
        "",
        true,
      ),
    ).toBe("/create/web/motif-wbmotif.webp");
    for (const look of lookChoices(""))
      for (const size of ["a2", "web", "sns"])
        expect(sampleImage(look, "", size, true), `${look} ${size}`).toBeNull();
    // 가게 탭은 그대로
    expect(goodPreviews("a2", "").length).toBeGreaterThan(0);
  });
});
