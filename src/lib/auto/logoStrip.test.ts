import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { logoBandLine, logoBandRatio, logoBandRatioOf, pasteLogos } from "./logoStrip";

/** 단색 그림 data URL */
async function plain(w: number, h: number, rgb: [number, number, number]): Promise<string> {
  const buf = await sharp({
    create: { width: w, height: h, channels: 3, background: { r: rgb[0], g: rgb[1], b: rgb[2] } },
  })
    .jpeg()
    .toBuffer();
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}
/** 흰 바탕 위 검정 네모 로고 (JPEG 처럼 막힌 바탕) */
const logo = () =>
  sharp({
    create: { width: 200, height: 100, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .composite([
      {
        input: {
          create: { width: 160, height: 60, channels: 3, background: { r: 20, g: 20, b: 20 } },
        },
        left: 20,
        top: 20,
      },
    ])
    .png()
    .toBuffer();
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
  it("거의 흰 띠: 판 없이 로고를 원래 색으로 가운데 · 흰 바탕은 투명 (흰 상자가 뜨지 않음)", async () => {
    const out = await pasteLogos(await plain(400, 600, [235, 230, 220]), [await logo()]);
    // 한 가지 색 그림이라 띠가 정한 높이(45px)의 두 배까지 넓어짐 → 띠 가운데 y ≈ 554. 로고 가운데는 어둡고, 옆은 띠 색
    const mid = await pixel(out, 200, 554);
    expect(Math.max(...mid)).toBeLessThan(80);
    const side = await pixel(out, 40, 554);
    expect(Math.min(...side)).toBeGreaterThan(200);
  });
  it('어두운 띠: 로고는 원래 색 그대로 흰 둥근 판 위에 (2026-12-08 대표 "추천 방식으로")', async () => {
    const out = await pasteLogos(await plain(400, 600, [30, 40, 90]), [await logo()]);
    // 띠 가운데 y ≈ 555: 로고 가운데는 원래 검정, 로고 옆은 흰 판, 판 밖은 띠 색
    const mid = await pixel(out, 200, 555);
    expect(Math.max(...mid)).toBeLessThan(80);
    const plate = await pixel(out, 157, 555);
    expect(Math.min(...plate)).toBeGreaterThan(220);
    const band = await pixel(out, 40, 555);
    expect(band[2]).toBeGreaterThan(band[0] + 30);
  });
  it("로고가 없거나 읽지 못하면 그림 그대로", async () => {
    const img = await plain(100, 100, [255, 0, 0]);
    expect(await pasteLogos(img, [])).toBe(img);
    expect(await pasteLogos(img, [Buffer.from("not an image")])).toBe(img);
  });
});

describe("AI 가 비운 띠가 더 높으면 거기서부터 칠한다 (2026-12-08 실서버: 칠한 띠 위에 옅은 줄)", () => {
  it("고른 색 줄이 이어진 데까지 띠를 넓힌다", async () => {
    // 위 520px 은 줄무늬(사진 같은 곳), 아래 80px 은 고른 색 — 정한 띠 45px 보다 큼
    const stripes = Buffer.alloc(400 * 520 * 3);
    for (let i = 0; i < stripes.length; i += 3)
      stripes[i] = stripes[i + 1] = stripes[i + 2] = Math.floor(((i / 3) % 400) / 20) % 2 ? 0 : 255;
    const top = await sharp(stripes, { raw: { width: 400, height: 520, channels: 3 } })
      .png()
      .toBuffer();
    const buf = await sharp({
      create: { width: 400, height: 600, channels: 3, background: { r: 200, g: 150, b: 160 } },
    })
      .composite([{ input: top, left: 0, top: 0 }])
      .jpeg({ quality: 95 })
      .toBuffer();
    const out = await pasteLogos(`data:image/jpeg;base64,${buf.toString("base64")}`, [
      await logo(),
    ]);
    // 정한 띠(45px) 위인 y=540 도 칠한 띠 색 하나
    const a = await pixel(out, 20, 540);
    const b = await pixel(out, 20, 590);
    expect(a.map((v, k) => Math.abs(v - b[k])).every((d) => d < 6)).toBe(true);
  });
  it("AI 가 맨 아래까지 그렸으면 글을 덮지 않고 포스터를 줄여 위에 둔다 (2026-12-08 실서버: 연락처 줄 아래쪽이 띠에 가려짐)", async () => {
    // 전체가 줄무늬(띠 없음), 맨 아래 10줄만 빨강 = 맨 아래 연락처 줄 대신
    const raw = Buffer.alloc(400 * 600 * 3);
    for (let p = 0; p < 400 * 600; p++) {
      const y = Math.floor(p / 400);
      const red = y >= 590;
      raw[p * 3] = red ? 255 : Math.floor((p % 400) / 20) % 2 ? 0 : 255;
      raw[p * 3 + 1] = red ? 0 : Math.floor((p % 400) / 20) % 2 ? 0 : 255;
      raw[p * 3 + 2] = red ? 0 : Math.floor((p % 400) / 20) % 2 ? 0 : 255;
    }
    const buf = await sharp(raw, { raw: { width: 400, height: 600, channels: 3 } })
      .png()
      .toBuffer();
    const out = await pasteLogos(`data:image/png;base64,${buf.toString("base64")}`, [await logo()]);
    // 포스터가 600 - 45 = 555 높이로 줄어 맨 아래 빨강 줄은 y ≈ 546~554 에 남음 (가려지지 않음)
    const red = await pixel(out, 200, 550);
    expect(red[0]).toBeGreaterThan(150);
    expect(red[1]).toBeLessThan(110);
    // 크기는 그대로
    const meta = await sharp(Buffer.from(out.split(",")[1], "base64")).metadata();
    expect([meta.width, meta.height]).toEqual([400, 600]);
  });
});
