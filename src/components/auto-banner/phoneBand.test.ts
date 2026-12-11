import { describe, expect, it } from "vitest";
import { BANNER_SIZES, type TextLayer } from "../banner-editor/templates";
import { phoneBand } from "../banner-editor/parts";
import { bandHeight } from "../scene3d/spec";
import { measureDesign, textBox } from "../scene3d/measure";
import { composeFree } from "./composeFree";
import { normalizePlan } from "./layoutPlan";
import type { StyleId } from "./presets";
import type { Content } from "./copy";

/**
 * 아래 전화 띠 (2026-11-17 사용자 지적 "전화번호가 바닥에 붙은 것처럼 다 잘려 있어"):
 * 일반 배치가 비워 둔 자리보다 띠가 커서 화면 아래로 삐져나가던 것을 고쳤다. 모든 크기에서 띠·글자가 그림 안에, 바닥과 띄워서.
 */

const STYLES = ["directors_cut", "trend_event"] as StyleId[];
const COLORS = {
  main: "#1b1b1b",
  onMain: "#ffffff",
  accent: "#f37021",
  ink: "#222222",
} as Parameters<typeof phoneBand>[5];
const content: Content = {
  label: "가을 이벤트",
  title: "가을 피부\n수분 충전",
  offer: "첫 방문 20% 할인",
  period: "11.1 — 11.30",
  points: ["1인 프라이빗 룸", "100% 예약제"],
  menus: [{ name: "수분 관리", price: "70000" }],
  name: "라온 에스테틱 해운대점",
  phone: "051-123-4567",
  address: "부산 해운대구 해운대로 123, 2층",
  footer: "",
};

describe("전화 띠", () => {
  it.each(BANNER_SIZES.map((s) => [s.id, s] as const))(
    "%s: 비워 둔 높이에 꼭 맞고 글자가 띠 안, 바닥과 띄움",
    (_, size) => {
      const H = size.height;
      const h = bandHeight(size);
      const part = phoneBand(
        size,
        H - h,
        content.address!,
        content.phone!,
        content.name!,
        COLORS,
        h,
      );
      expect(part.height).toBe(h);
      for (const l of part.layers) {
        if (l.kind === "text") {
          const b = textBox(l as TextLayer);
          expect(b.y).toBeGreaterThanOrEqual(H - h);
          // 바닥에서 띠 높이의 5% 이상 띄움 (붙어 보이지 않게)
          expect(b.y + b.h).toBeLessThanOrEqual(H - h * 0.05);
        } else {
          expect(l.y + (l as { height: number }).height).toBeLessThanOrEqual(H + 1);
        }
      }
    },
  );

  it.each(BANNER_SIZES.map((s) => [s.id, s] as const))(
    "%s: 실제 배치에서 전화 띠 글자가 화면 밖으로 나가지 않는다 (재는 코드)",
    (_, size) => {
      const plan = normalizePlan(
        {
          blocks: ["label", "sub", "checklist", "prices", "offer_band", "period", "contact_band"],
          photo: "none",
        },
        STYLES,
        STYLES,
      )!;
      const out = composeFree(plan, content, size, null, null);
      // 배치가 레이어 이름을 fr-p… 로 다시 붙이므로 글 내용으로 찾는다 (전화번호 · "가게 이름 · 주소" 줄)
      const phoneTexts = out.layers.filter(
        (l) =>
          l.kind === "text" &&
          ((l as TextLayer).text === content.phone ||
            (l as TextLayer).text.startsWith(`${content.name}  ·  `)),
      );
      expect(phoneTexts.length).toBeGreaterThan(0);
      const edge = measureDesign(null, out.layers, size).issues.filter(
        (i) => i.kind === "edge" && phoneTexts.some((t) => t.id === i.a),
      );
      expect(edge).toEqual([]);
      for (const t of phoneTexts) {
        const b = textBox(t as TextLayer);
        expect(b.y + b.h).toBeLessThanOrEqual(size.height);
      }
    },
  );
});
