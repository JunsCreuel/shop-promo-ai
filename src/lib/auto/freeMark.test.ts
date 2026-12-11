import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { FREE_MAX, freeMark } from "./freeMark";

/** 무료 체험 표시 (2026-11-25): 결과는 긴 변 1600px 이하 JPEG, 가운데 PROMO. */
describe("freeMark", () => {
  it("큰 그림을 줄이고 표시를 박은 JPEG 를 준다", async () => {
    const src = readFileSync(path.join(process.cwd(), "public/create/goods/sns-fitness.webp"));
    const big = await sharp(src).resize(2160, 2700).jpeg().toBuffer();
    const out = await freeMark(`data:image/jpeg;base64,${big.toString("base64")}`);
    expect(out.startsWith("data:image/jpeg;base64,")).toBe(true);
    const buf = Buffer.from(out.split(",")[1], "base64");
    const meta = await sharp(buf).metadata();
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBe(FREE_MAX);
    // 눈으로 볼 때: FREE_MARK_OUT=파일경로 npx vitest run src/lib/auto/freeMark.test.ts
    if (process.env.FREE_MARK_OUT) writeFileSync(process.env.FREE_MARK_OUT, buf);
  }, 30_000);

  it("작은 그림은 키우지 않는다", async () => {
    const small = await sharp({
      create: { width: 600, height: 800, channels: 3, background: "#334455" },
    })
      .png()
      .toBuffer();
    const out = await freeMark(`data:image/png;base64,${small.toString("base64")}`);
    const meta = await sharp(Buffer.from(out.split(",")[1], "base64")).metadata();
    expect([meta.width, meta.height]).toEqual([600, 800]);
  }, 30_000);
});
