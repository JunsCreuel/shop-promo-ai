import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { flattenForUpscale, hasAlpha, reattachAlpha } from "./imageGen";

/**
 * P-004 다운로드 합성 (2026-11-25): "인쇄용 고화질"이 쓰는 키우는 모델은 JPEG 만 돌려줘서 누끼 층(투명 WebP)이 네모 상자가 됐다.
 * 투명한 곳을 가장자리 색으로 채워 보내고(모델 대신 sharp 로 2배 + JPEG), 원래 알파를 2배로 키워 다시 붙이면 투명이 남는지.
 */
describe("인쇄용 고화질에서 누끼 층 투명 지키기", () => {
  it("가운데 빨간 원만 불투명한 40×30 → 80×60 PNG, 모서리는 투명·가운데는 빨강", async () => {
    const W = 40,
      H = 30;
    const rgba = Buffer.alloc(W * H * 4);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if ((x - 20) ** 2 + (y - 15) ** 2 <= 100) rgba.set([220, 40, 30, 255], (y * W + x) * 4);
    const src = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
      .webp({ lossless: true })
      .toBuffer();
    expect(await hasAlpha(src)).toBe(true);

    const prep = await flattenForUpscale(src);
    expect(await hasAlpha(prep.flat)).toBe(false);
    // 키우는 모델 대신: 2배 + JPEG (모델 결과와 같은 형식)
    const fakeUp = await sharp(prep.flat)
      .resize(W * 2, H * 2)
      .jpeg({ quality: 90 })
      .toBuffer();
    const out = await reattachAlpha(fakeUp, prep.alpha);

    const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height, info.channels]).toEqual([80, 60, 4]);
    const px = (x: number, y: number) => [...data.subarray((y * 80 + x) * 4, (y * 80 + x) * 4 + 4)];
    expect(px(2, 2)[3]).toBe(0); // 모서리 투명
    const c = px(40, 30);
    expect(c[3]).toBe(255);
    expect(c[0]).toBeGreaterThan(180); // 빨강
    expect(c[1]).toBeLessThan(90);
  });

  it("불투명한 사진은 투명한 곳이 없다고 본다 (예전처럼 JPEG)", async () => {
    const jpg = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#336699" } })
      .jpeg()
      .toBuffer();
    expect(await hasAlpha(jpg)).toBe(false);
  });
});
