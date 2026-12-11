import { describe, expect, it } from "vitest";
import { BANNER_SIZES, type Layer } from "../banner-editor/templates";
import type { LayoutPlan } from "../auto-banner/layoutPlan";
import type { Content } from "../auto-banner/copy";
import { composeFree } from "../auto-banner/composeFree";
import { buildScene, SCENE_UNIT, type SceneSpec } from "./spec";
import { measureDesign, measureLine, sceneBox, textBox } from "./measure";

/** 재는 코드: 겹침·가장자리·대비를 숫자로 판정하는지 */

const sns = BANNER_SIZES.find((s) => s.id === "sns")!;
const bg: Layer = {
  id: "bg",
  kind: "rect",
  x: 0,
  y: 0,
  width: 1080,
  height: 1080,
  fill: "#ffffff",
};
const text = (
  id: string,
  t: string,
  x: number,
  y: number,
  fill = "#161616",
  fontSize = 40,
): Layer => ({
  id,
  kind: "text",
  text: t,
  x,
  y,
  width: 600,
  fontSize,
  fontWeight: "700",
  fill,
  align: "left",
});
/** 화면 가운데(세계 0,0)에 크기 2칸(360px)짜리 소품 하나 */
const spec: SceneSpec = {
  w: 1080,
  h: 1080,
  dark: false,
  shadow: "#000000",
  shadowOpacity: 0.2,
  rim: null,
  items: [{ kind: "gift", x: 0, y: 0, z: 0, s: 2, color: "#ff6547", mat: "gloss", role: "hero" }],
};

describe("재는 코드", () => {
  it("소품 네모는 크기 s 칸 × SCENE_UNIT px 근처, 화면 가운데", () => {
    const b = sceneBox(spec, spec.items[0]);
    expect(b.w).toBeGreaterThan(2 * SCENE_UNIT * 0.85);
    expect(b.w).toBeLessThan(2 * SCENE_UNIT * 1.05);
    expect(b.x + b.w / 2).toBeCloseTo(540, 0);
    expect(b.y + b.h / 2).toBeCloseTo(540, 0);
  });

  it("평면 글자 네모는 칸 너비가 아니라 글자 길이만큼, 정렬을 따른다", () => {
    const l = {
      ...(text("t", "가나다", 100, 100) as Extract<Layer, { kind: "text" }>),
      align: "center" as const,
    };
    const b = textBox(l);
    expect(b.w).toBe(120);
    expect(b.x).toBe(100 + (600 - 120) / 2);
  });

  it("떨어져 있으면 통과", () => {
    const ms = measureDesign(spec, [bg, text("fr-label", "가을 이벤트", 80, 60)], sns);
    expect(ms.issues).toEqual([]);
    expect(ms.ok).toBe(true);
    expect(measureLine(ms)).toBe("통과");
  });

  it("소품이 글자를 덮으면 겹침", () => {
    const ms = measureDesign(spec, [bg, text("fr-phone", "051-123-4567", 420, 520)], sns);
    expect(ms.counts.overlap).toBe(1);
    expect(ms.issues[0].b).toContain("전화");
  });

  it("그린 뒤 실제 네모를 주면 어림 대신 그것으로 잰다 (두께·기울기로 커진 만큼 겹침이 잡힘)", () => {
    const label = text("fr-label", "가을 이벤트", 80, 60);
    expect(measureDesign(spec, [bg, label], sns).counts.overlap).toBe(0);
    const ms = measureDesign(spec, [bg, label], sns, [{ x: 60, y: 40, w: 600, h: 600 }]);
    expect(ms.counts.overlap).toBe(1);
    expect(ms.boxes[0].box).toEqual({ x: 60, y: 40, w: 600, h: 600 });
  });

  it("글자가 화면 밖으로 나가면 가장자리", () => {
    const ms = measureDesign(null, [bg, text("fr-meta", "부산 해운대구 우동", 900, 60)], sns);
    expect(ms.counts.edge).toBe(1);
  });

  it("입체 주인공이 가장자리에 붙으면 가장자리 (장식은 괜찮음)", () => {
    const edge: SceneSpec = {
      ...spec,
      items: [
        { ...spec.items[0], x: 2.5 },
        { kind: "sphere", x: 2.9, y: 0, z: 0, s: 0.5, color: "#fff", mat: "gloss", role: "decor" },
      ],
    };
    const ms = measureDesign(edge, [bg], sns);
    expect(ms.counts.edge).toBe(1);
    expect(ms.issues[0].a).toContain("주인공");
  });

  it("흰 바탕에 옅은 글자면 대비, 짙은 판 위 흰 글자는 통과", () => {
    const pale = measureDesign(
      null,
      [bg, text("fr-period", "11.1 — 11.30", 80, 60, "#ffd3bf", 30)],
      sns,
    );
    expect(pale.counts.contrast).toBe(1);
    const panel: Layer = {
      id: "fr-offer-bg",
      kind: "rect",
      x: 60,
      y: 40,
      width: 700,
      height: 100,
      fill: "#1d2130",
    };
    const onPanel = measureDesign(
      null,
      [bg, panel, text("fr-offer", "첫 방문 20% 할인", 80, 60, "#ffffff", 30)],
      sns,
    );
    expect(onPanel.counts.contrast).toBe(0);
  });

  it("반투명 글자는 바탕과 섞은 색으로 잰다", () => {
    const soft = measureDesign(
      null,
      [bg, text("fr-meta", "부산 해운대구", 80, 60, "rgba(22,22,22,0.15)", 30)],
      sns,
    );
    expect(soft.counts.contrast).toBe(1);
  });

  it("사진 위 글자는 색을 몰라 대비를 재지 않는다", () => {
    const photo: Layer = {
      id: "photo",
      kind: "image",
      src: "data:x",
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
    };
    const ms = measureDesign(null, [bg, photo, text("fr-sub", "부제", 80, 60, "#ffffff", 30)], sns);
    expect(ms.counts.contrast).toBe(0);
  });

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
  for (const id of ["xbanner", "a2", "banner3000", "sns"]) {
    it(`${id}: 실제 3D 배너를 재면 물체·글자 네모가 모두 잡히고, 입체 제목은 화면 안`, () => {
      const size = BANNER_SIZES.find((s) => s.id === id)!;
      for (const variant of [0, 1]) {
        const sc = buildScene(plan, content, size, { industry: "skin", variant });
        const out = composeFree(plan, content, size, null, null, null, false, { src: null });
        const ms = measureDesign(sc, out.layers, size);
        expect(ms.boxes.filter((b) => b.from === "3d")).toHaveLength(sc.items.length);
        expect(ms.boxes.some((b) => b.from === "flat" && b.role === "text")).toBe(true);
        expect(ms.issues.filter((i) => i.kind === "edge" && i.a.startsWith("입체 제목"))).toEqual(
          [],
        );
      }
    });
  }
});
