import { describe, expect, it } from "vitest";
import { BANNER_SIZES } from "../banner-editor/templates";
import type { LayoutPlan } from "../auto-banner/layoutPlan";
import type { Content } from "../auto-banner/copy";
import { composeFree } from "../auto-banner/composeFree";
import { SCENE_UNIT, bandHeight, buildScene, offerNumber, sceneZones } from "./spec";

/** 3D 디자인 배너: 장면 설계가 크기마다 화면 안에 들어가는지, 사장님 정보가 평면 글자로 빠짐없이 들어가는지 */

const plan: LayoutPlan = {
  direction: "info_rich",
  photoStyle: "trend_event",
  photo: "top",
  photoShare: 40,
  bg: "#fff5ec",
  bg2: "#ffd3bf",
  ink: "#3a1c14",
  accent: "#ff6547",
  onAccent: "#ffffff",
  titleFont: "bubble",
  titleSize: "l",
  titleAlign: "center",
  titleStyle: "accent_line2",
  blocks: ["label", "checklist", "prices", "offer_badge", "period", "contact_band"],
  decor: "frame",
};
const content: Content = {
  label: "AUTUMN EVENT",
  title: "가을 피부\n수분 충전",
  sub: "1:1 맞춤 관리",
  offer: "첫 방문 20% 할인",
  menus: [
    { name: "수분 관리", price: "70000" },
    { name: "리프팅 케어", price: "90000" },
  ],
  period: "11.1 — 11.30",
  points: ["1인 프라이빗 룸", "100% 예약제"],
  address: "부산 해운대구",
  name: "라온 에스테틱",
  phone: "051-123-4567",
  footer: "",
};

describe("3D 장면 설계", () => {
  it("제목·혜택 숫자는 기본 글꼴(동글동글)로, 고른 글꼴이 있으면 그 글꼴로, 입체 두께는 얇게", () => {
    const size = BANNER_SIZES.find((s) => s.id === "xbanner")!;
    for (const variant of [0, 1]) {
      const texts = buildScene(plan, content, size, { industry: "skin", variant }).items.flatMap(
        (i) => (i.kind === "text" ? [i] : []),
      );
      expect(texts.map((t) => t.font)).toEqual(texts.map(() => "bagel"));
      for (const t of texts) expect(t.depth).toBeLessThan(0.25);
    }
    const picked = buildScene(plan, content, size, {
      industry: "skin",
      variant: 0,
      font: "heavy",
    }).items.flatMap((i) => (i.kind === "text" ? [i.font] : []));
    expect(new Set(picked)).toEqual(new Set(["heavy"]));
  });

  it("혜택에서 크게 세울 숫자를 뽑는다", () => {
    expect(offerNumber("첫 방문 20% 할인")?.big).toBe("20%");
    expect(offerNumber("커피 1+1")?.big).toBe("1+1");
    expect(offerNumber("회원 전용 혜택")).toBeNull();
    // 날짜·순서 숫자는 혜택 숫자가 아니다
    expect(offerNumber("11월 등록 고객 한정 혜택")).toBeNull();
    expect(offerNumber("11월 등록 시 PT 3회 무료")?.big).toBe("3회");
    expect(offerNumber("2층 오픈 기념 30% 할인")?.big).toBe("30%");
  });

  for (const size of BANNER_SIZES) {
    it(`${size.id}: 다섯 칸이 화면 안에 있고 장면 물체도 화면 근처에 놓인다`, () => {
      const z = sceneZones(size, bandHeight(size));
      for (const b of Object.values(z)) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(size.width + 1);
        expect(b.y + b.h).toBeLessThanOrEqual(size.height + 1);
        expect(b.w).toBeGreaterThan(0);
        expect(b.h).toBeGreaterThan(0);
      }
      for (const variant of [0, 1, 2, 3]) {
        const spec = buildScene(plan, content, size, { industry: "skin", variant });
        const texts = spec.items
          .filter((i) => i.kind === "text")
          .map((i) => (i.kind === "text" ? i.text : ""));
        // 제목 두 줄 + 혜택 숫자가 입체 글자로
        expect(texts).toEqual(expect.arrayContaining(["가을 피부", "수분 충전", "20%"]));
        for (const it of spec.items) {
          expect(Math.abs(it.x)).toBeLessThanOrEqual(size.width / SCENE_UNIT / 2 + 0.6);
          expect(Math.abs(it.y)).toBeLessThanOrEqual(size.height / SCENE_UNIT / 2 + 0.6);
          expect(Number.isFinite(it.z)).toBe(true);
        }
      }
    });

    it(`${size.id}: 3D 배너에서도 가격·기간·전화·혜택 문장은 평면 글자로 들어간다`, () => {
      const out = composeFree(plan, content, size, null, null, null, false, {
        src: "data:image/png;base64,AAAA",
      });
      const text = out.layers.flatMap((l) => (l.kind === "text" ? [l.text] : [])).join("\n");
      for (const must of [
        "첫 방문 20% 할인",
        "수분 관리",
        "리프팅 케어",
        "11.1 — 11.30",
        "051-123-4567",
        "1인 프라이빗 룸",
      ])
        expect(text).toContain(must);
      // 제목은 3D 그림이 맡으므로 평면 제목은 없다
      expect(out.layers.some((l) => l.id.startsWith("fr-title"))).toBe(false);
      expect(out.layers.some((l) => l.id === "fr-scene" && l.kind === "image" && l.locked)).toBe(
        true,
      );
    });
  }

  it("AI 가 설계도에서 고른 주인공 소품·구도를 따른다 (없으면 업종·시안 번호로)", () => {
    const size = BANNER_SIZES[0];
    const kinds = (p: LayoutPlan, variant = 0) =>
      buildScene(p, content, size, { industry: "skin", variant }).items.map((i) => i.kind);
    // 고른 소품이 업종 기본(크림 통) 대신 들어간다
    expect(kinds({ ...plan, hero: "cup" })).toContain("cup");
    expect(kinds({ ...plan, hero: "cup" })).not.toContain("jar");
    // badge = 둥근 판 + 숫자, float = 판 없이 숫자, stage = 숫자 없이 소품
    expect(kinds({ ...plan, compose: "badge" }, 1)).toContain("disc");
    expect(kinds({ ...plan, compose: "float" }, 0)).not.toContain("disc");
    const stage = buildScene({ ...plan, compose: "stage" }, content, size, {
      industry: "skin",
      variant: 0,
    });
    expect(
      stage.items.filter((i) => i.kind === "text").map((i) => (i.kind === "text" ? i.text : "")),
    ).not.toContain("20%");
    // 안 골랐으면 예전처럼 짝수 시안 = 판, 홀수 시안 = 떠 있는 숫자
    expect(kinds(plan, 0)).toContain("disc");
    expect(kinds(plan, 1)).not.toContain("disc");
  });

  it("숫자가 없는 혜택이면 숫자 대신 업종 소품이 주인공이 된다", () => {
    const spec = buildScene(plan, { ...content, offer: "회원 전용 혜택" }, BANNER_SIZES[0], {
      industry: "cafe",
      variant: 0,
    });
    expect(spec.items.some((i) => i.kind === "cup")).toBe(true);
    expect(spec.items.filter((i) => i.kind === "text")).toHaveLength(2);
  });
});
