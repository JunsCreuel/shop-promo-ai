import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { clearHiddenPixels } from "./cutoutClean";

/**
 * 2026-11-28 P-018: Bria 누끼 PNG 는 투명한 곳의 색 값에 원래 사진(창문·나무 식탁·소스 방울)을 그대로 남김 →
 * 투명도를 무시하는 그림 AI 가 지운 식탁·방울을 같은 자리에 다시 그렸음 (컬러 블록 시험 · 풀 사진 시험).
 */
describe("누끼 투명한 곳 비우기", () => {
  const png = (pixels: number[]) =>
    sharp(Buffer.from(pixels), { raw: { width: pixels.length / 4, height: 1, channels: 4 } })
      .png()
      .toBuffer();
  const rgba = async (buf: Buffer) => [...(await sharp(buf).ensureAlpha().raw().toBuffer())];

  it("완전히 투명한 곳에 남은 원래 사진 색은 흰색으로, 보이는 곳·반투명 가장자리는 그대로", async () => {
    // 식탁 갈색이 숨어 있는 투명 화소 · 냄비 화소 · 반투명 가장자리
    const out = await clearHiddenPixels(
      await png([140, 120, 100, 0, 10, 20, 30, 255, 90, 60, 40, 128]),
    );
    expect(await rgba(out)).toEqual([255, 255, 255, 0, 10, 20, 30, 255, 90, 60, 40, 128]);
  });

  it("PNG 가 아니어도 투명도가 없으면 색을 바꾸지 않는다", async () => {
    const jpg = await sharp(Buffer.from([200, 100, 50]), {
      raw: { width: 1, height: 1, channels: 3 },
    })
      .png()
      .toBuffer();
    const px = await rgba(await clearHiddenPixels(jpg));
    expect(px.slice(0, 3)).toEqual([200, 100, 50]);
    expect(px[3]).toBe(255);
  });
});
