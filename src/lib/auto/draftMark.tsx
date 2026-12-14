import "server-only";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { loadOgFont } from "./ogFont";

/**
 * 기초 시안을 사장님께 보여 줄 때의 표시. 긴 변을 줄이고, 어디를 잘라도 남도록 PROMO. 를 화면 전체에 되풀이한 뒤 가운데에 크게 한 번 더 박는다.
 * 실패하면 오류를 던진다 (표시 없는 그림을 대신 주지 않는다).
 */
export const DRAFT_MARK_MAX = 1200;

async function logo(w: number, h: number, size: number, alpha: number): Promise<Buffer> {
  const res = new ImageResponse(
    (
      <div style={{ width: w, height: h, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", transform: "rotate(-24deg)", fontFamily: "Gmarket", fontSize: size, color: `rgba(255,255,255,${alpha})`, textShadow: `0 1px 6px rgba(0,0,0,${alpha * 0.8})` }}>
          PROMO<span style={{ color: `rgba(243,112,33,${alpha + 0.2})` }}>.</span>
        </div>
      </div>
    ),
    { width: w, height: h, fonts: [{ name: "Gmarket", data: await loadOgFont("gmarket"), weight: 700, style: "normal" }] },
  );
  return Buffer.from(await res.arrayBuffer());
}

export async function markDraft(original: Buffer): Promise<Buffer> {
  const base = await sharp(original).resize({ width: DRAFT_MARK_MAX, height: DRAFT_MARK_MAX, fit: "inside", withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = base.info;
  const cell = Math.round(w / 3);
  const [tile, big] = await Promise.all([logo(cell, Math.round(cell * 0.75), Math.round(cell * 0.19), 0.38), logo(w, h, Math.round(w * 0.16), 0.5)]);
  return sharp(base.data)
    .composite([
      { input: tile, tile: true, left: 0, top: 0 },
      { input: big, left: 0, top: 0 },
    ])
    .jpeg({ quality: 84 })
    .toBuffer();
}
