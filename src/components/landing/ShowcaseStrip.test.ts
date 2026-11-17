import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cardCaption, cardShape } from "@/lib/showcase/kinds";
import { ShowcaseStrip } from "./ShowcaseStrip";

/** 첫 화면 예시 띠: 예시가 없으면 아무것도 안 그림, 적으면 되풀이해 채우고 되풀이는 화면 읽기에서 뺌 */
const card = (id: string, w = 400, h = 1200, label = "X배너") => ({ id, imageUrl: `https://firebasestorage.googleapis.com/x/${id}.jpg`, label, industry: "피부·에스테틱", w, h });
const html = (cards: ReturnType<typeof card>[]) => renderToStaticMarkup(createElement(ShowcaseStrip, { cards }));

describe("첫 화면 예시 띠", () => {
  it("예시가 없으면 그리지 않는다", () => {
    expect(html([])).toBe("");
  });

  it("3장이면 8장 넘게(9장) 채운 줄을 두 번 이어 붙이고, 원본 3장만 화면 읽기에 남긴다", () => {
    const out = html([card("a"), card("b"), card("c")]);
    expect(out.match(/<li /g)).toHaveLength(18);
    expect(out.match(/aria-hidden="true"/g)).toHaveLength(15);
    expect(out.match(/showcase-dup/g)).toHaveLength(15);
    expect(out).toContain("--showcase-duration:54s");
    expect(out).toContain("피부·에스테틱 X배너 예시");
    expect(out).toContain("X배너 · 피부·에스테틱");
  });

  it("그림은 원래 비율 그대로: 세로형은 높이를, 가로형(현수막)은 너비를 맞춘다", () => {
    const out = html([card("tall", 400, 1200), card("wide", 1200, 360, "현수막")]);
    expect(out).toContain("aspect-ratio:400 / 1200");
    expect(out).toContain("aspect-ratio:1200 / 360");
    // 너비·높이 속성이 있어서 맞추지 않는 쪽을 auto 로 풀어야 비율이 먹는다 (안 풀면 그림이 잘림)
    expect(out).toMatch(/tall\.jpg[^>]*class="h-72 w-auto /);
    expect(out).toMatch(/wide\.jpg[^>]*class="h-auto w-80 /);
  });
});

describe("예시 카드 모양·이름표", () => {
  it("가로가 세로의 1.6배를 넘으면 가로형", () => {
    expect(cardShape(1200, 360)).toBe("wide");
    expect(cardShape(1080, 1080)).toBe("tall");
    expect(cardShape(848, 1200)).toBe("tall");
    expect(cardShape(0, 0)).toBe("tall");
  });
  it("업종이 없으면 종류만", () => {
    expect(cardCaption("포스터", "")).toBe("포스터");
    expect(cardCaption("포스터", "음식점")).toBe("포스터 · 음식점");
  });
});
