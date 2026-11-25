import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { freeMark } from "./freeMark";
import { FREE_MAX, badgeBox } from "./freeMarkLayout";

/** 무료 체험 표시 (2026-11-25): 배지가 그림 안에 들어가고, 결과는 긴 변 1600px 이하 JPEG */
describe("freeMark", () => {
  it.each([
    [1080, 1080],
    [1280, 1600],
    [1600, 900],
    [900, 1600],
    [600, 600],
  ])("배지가 %ix%i 그림 안에 들어간다", (w, h) => {
    const b = badgeBox(w, h);
    expect(b.x).toBeGreaterThan(0);
    expect(b.y).toBeGreaterThan(0);
    expect(b.x + b.bw).toBeLessThan(w);
    expect(b.y + b.bh).toBeLessThan(h);
    // 휴대폰으로 찍히는 QR 크기 (짧은 변의 17%)
    expect(b.qr).toBeGreaterThanOrEqual(Math.round(Math.min(w, h) * 0.17));
  });

  it("큰 그림을 줄이고 표시를 박은 JPEG 를 준다", async () => {
    const src = readFileSync(path.join(process.cwd(), "public/create/goods/sns-fitness.webp"));
    const big = await sharp(src).resize(2160, 2700).jpeg().toBuffer();
    const out = await freeMark(`data:image/jpeg;base64,${big.toString("base64")}`, "https://example.test");
    expect(out.startsWith("data:image/jpeg;base64,")).toBe(true);
    const buf = Buffer.from(out.split(",")[1], "base64");
    const meta = await sharp(buf).metadata();
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBe(FREE_MAX);
    // 눈으로 볼 때: FREE_MARK_OUT=파일경로 npx vitest run src/lib/auto/freeMark.test.ts
    if (process.env.FREE_MARK_OUT) writeFileSync(process.env.FREE_MARK_OUT, buf);
  }, 30_000);
});
