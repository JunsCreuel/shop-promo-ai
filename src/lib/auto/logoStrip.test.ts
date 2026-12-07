import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { logoBandLine, logoBandRatio, logoBandRatioOf, pasteLogos } from "./logoStrip";

/** 단색 그림 data URL */
async function plain(w: number, h: number, rgb: [number, number, number]): Promise<string> {
  const buf = await sharp({ create: { width: w, height: h, channels: 3, background: { r: rgb[0], g: rgb[1], b: rgb[2] } } }).jpeg().toBuffer();
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}
/** 흰 바탕 위 검정 네모 로고 (JPEG 처럼 막힌 바탕) */
const logo = () => sharp({ create: { width: 200, height: 100, channels: 3, background: { r: 255, g: 255, b: 255 } } }).composite([{ input: { create: { width: 160, height: 60, channels: 3, background: { r: 20, g: 20, b: 20 } } }, left: 20, top: 20 }]).png().toBuffer();
async function pixel(dataUrl: string, x: number, y: number): Promise<number[]> {
  const buf = Buffer.from(dataUrl.split(",")[1], "base64");
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}

describe("아래 로고 줄 (2026-12-08 대표)", () => {
  it("띠 높이: 세로 포스터는 얇게, 가로 배너는 두껍게", () => {
    expect(logoBandRatio(1000, 1333)).toBe(0.075);
    expect(logoBandRatio(1000, 1000)).toBe(0.09);
    expect(logoBandRatioOf("16:9")).toBe(0.13);
  });
  it("그림 AI 에게는 띠를 비우고 로고를 그리지 말라고만 — 고쳐 그리기면 예전 로고 줄도 비움", () => {
    expect(logoBandLine("3:4", false)).toContain("bottom 8%");
    expect(logoBandLine("3:4", false)).toContain("never draw any logo");
    expect(logoBandLine("3:4", false)).not.toContain("already has a row of logos");
    expect(logoBandLine("3:4", true)).toContain("already has a row of logos");
  });
  it("밝은 띠: 로고를 원래 색으로 가운데 · 흰 바탕은 투명 (흰 상자가 뜨지 않음)", async () => {
    const out = await pasteLogos(await plain(400, 600, [235, 230, 220]), [await logo()]);
    // 띠 = 아래 45px(7.5%) · 로고 가운데는 어둡고, 로고 흰 바탕 자리는 띠 색
    const mid = await pixel(out, 200, 600 - 22);
    expect(Math.max(...mid)).toBeLessThan(80);
    const side = await pixel(out, 150, 600 - 22);
    expect(Math.min(...side)).toBeGreaterThan(200);
  });
  it("어두운 띠: 로고를 하얀 한 가지 색으로", async () => {
    const out = await pasteLogos(await plain(400, 600, [30, 40, 90]), [await logo()]);
    const mid = await pixel(out, 200, 600 - 22);
    expect(Math.min(...mid)).toBeGreaterThan(200);
  });
  it("로고가 없거나 읽지 못하면 그림 그대로", async () => {
    const img = await plain(100, 100, [255, 0, 0]);
    expect(await pasteLogos(img, [])).toBe(img);
    expect(await pasteLogos(img, [Buffer.from("not an image")])).toBe(img);
  });
});
