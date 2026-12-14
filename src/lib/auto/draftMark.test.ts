// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { DRAFT_MARK_MAX, markDraft } from "./draftMark";

const plain = (c: string) => sharp({ create: { width: 1536, height: 2048, channels: 3, background: c } }).jpeg().toBuffer();

describe("기초 시안 워터마크", () => {
  it.each(["#ffffff", "#111111", "#c8202c"])("%s 바탕: 크기를 줄이고 아홉 칸 어디를 잘라도 표시가 남는다", async (bg) => {
    const out = await markDraft(await plain(bg));
    const { width, height } = await sharp(out).metadata();
    expect(Math.max(width, height)).toBe(DRAFT_MARK_MAX);
    const w = Math.floor(width / 3);
    const h = Math.floor(height / 3);
    for (let i = 0; i < 9; i++) {
      const cut = await sharp(out).extract({ left: (i % 3) * w, top: Math.floor(i / 3) * h, width: w, height: h }).toBuffer();
      const { channels } = await sharp(cut).stats();
      expect(Math.max(...channels.map((c) => c.stdev)), `${i}번 칸`).toBeGreaterThan(4);
    }
  }, 30_000);
});
