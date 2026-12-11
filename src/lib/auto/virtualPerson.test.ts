import sharp from "sharp";
import { expect, it } from "vitest";
import { stampVirtualPerson } from "./virtualPerson";

it("가상인물 표시는 사람 얼굴을 피해 가까운 가장자리의 잔잔한 자리에 찍는다", async () => {
  const [W, H] = [600, 800];
  // 오른쪽 위 절반은 글이 빽빽한 자리 (줄무늬)
  const stripes = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400">${Array.from({ length: 40 }, (_, i) => `<rect x="${(i % 2) * 20}" y="${i * 10}" width="280" height="5" fill="#fff"/>`).join("")}</svg>`,
  );
  const src = await sharp({ create: { width: W, height: H, channels: 3, background: "#203040" } })
    .composite([{ input: stripes, left: 300, top: 0 }])
    .jpeg({ quality: 95 })
    .toBuffer();
  const out = await stampVirtualPerson(src, [60, 10, 90, 45]);
  const [a, b] = await Promise.all([src, out].map((x) => sharp(x).greyscale().raw().toBuffer()));
  const hit: [number, number][] = [];
  for (let i = 0; i < a.length; i++)
    if (Math.abs(a[i] - b[i]) > 90) hit.push([i % W, Math.floor(i / W)]);
  expect(hit.length).toBeGreaterThan(50);
  // 줄무늬 밖, 사람과 같은 오른쪽 · 바로 아래
  expect(Math.min(...hit.map(([x]) => x))).toBeGreaterThan(400);
  expect(Math.min(...hit.map(([, y]) => y))).toBeGreaterThan(400);
  expect(Math.max(...hit.map(([, y]) => y))).toBeLessThan(480);
});
