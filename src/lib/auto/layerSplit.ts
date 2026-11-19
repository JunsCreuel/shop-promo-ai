import "server-only";
import sharp from "sharp";
import { falClient } from "./imageGen";
import { alphaBox, type Box } from "@/components/admin/layerMath";

/**
 * 레이어로 나누기 시험 (2026-11-19 사용자 "누끼를 따서 오브제를 직접 옮길 수 있는 수정 공간"). 관리자 시험 화면에서만.
 * 홍보물 그림 한 장 → fal Qwen Image Layered 가 원래 그림과 같은 크기의 투명 레이어 N장으로 나눈다
 * (물건을 뗀 자리 뒤 배경도 메워 준다고 함 — 시험으로 확인). 한 번 $0.05 ≈ 70원. 저장 안 함.
 * 봐야 할 것: 상품·장식·글자가 레이어마다 잘 갈라지는지, 옮긴 자리 뒤가 비지 않는지, 경계가 깨끗한지, 시간.
 */
export const LAYER_MODEL = "fal-ai/qwen-image-layered";
export const LAYER_COUNTS = [3, 4, 5, 6, 8] as const;
/** 모델에 보낼 긴 변 (큰 그림은 느리고 응답이 커짐) */
const SEND_MAX = 1280;

export type SplitLayer = { image: string; box: Box | null; cover: number };
export type SplitResult = { w: number; h: number; layers: SplitLayer[]; ms: number };

export async function splitLayers(input: { image: string; layers: number; caption?: string }): Promise<SplitResult> {
  const t0 = Date.now();
  const m = /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(input.image);
  if (!m) throw new Error("image");
  const png = await sharp(Buffer.from(m[1], "base64")).resize({ width: SEND_MAX, height: SEND_MAX, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  const url = await falClient().storage.upload(new Blob([new Uint8Array(png)], { type: "image/png" }));
  const res = await falClient().subscribe(LAYER_MODEL, {
    input: { image_url: url, num_layers: input.layers, output_format: "png", ...(input.caption ? { prompt: input.caption } : {}) },
  });
  const urls = ((res.data as { images?: { url?: string }[] }).images ?? []).map((i) => i.url ?? "").filter((u) => /^https:\/\//.test(u));
  if (!urls.length) throw new Error("empty");
  let w = 0, h = 0;
  const layers = await Promise.all(
    urls.map(async (u) => {
      const r = await fetch(u, { signal: AbortSignal.timeout(30_000) });
      if (!r.ok) throw new Error("download");
      const img = sharp(Buffer.from(await r.arrayBuffer())).ensureAlpha();
      const { data, info } = await img.clone().raw().toBuffer({ resolveWithObject: true });
      w = info.width;
      h = info.height;
      const { box, cover } = alphaBox(data, info.width, info.height);
      const webp = await img.webp({ quality: 90, alphaQuality: 100 }).toBuffer();
      return { image: `data:image/webp;base64,${webp.toString("base64")}`, box, cover };
    }),
  );
  return { w, h, layers, ms: Date.now() - t0 };
}
