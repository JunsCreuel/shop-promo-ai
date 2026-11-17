import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ShowcaseStrip } from "./ShowcaseStrip";

/** 첫 화면 예시 띠: 예시가 없으면 아무것도 안 그림, 적으면 되풀이해 채우고 되풀이는 화면 읽기에서 뺌 */
const card = (id: string) => ({ id, imageUrl: `https://firebasestorage.googleapis.com/x/${id}.jpg`, caption: `${id} 첫 줄`, productName: `${id} 상품`, storeName: `${id} 가게` });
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
    expect(out).toContain("a 가게 인스타 피드 이미지");
  });
});
