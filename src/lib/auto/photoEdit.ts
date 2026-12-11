import "server-only";
import sharp from "sharp";
import { falClient, removeBackground, upscaleImage } from "./imageGen";
import { FULL_MODEL, enginePhotoInput } from "./fullRender";

/**
 * 사진 편집기 (2026-11-20 P-030 사용자 "폰카메라로 찍어서 마음에 안 들면 편집할 수 있는 사진 편집기, 쓸 때마다 크레딧 차감").
 * 도구 셋 — 사장님이 올린 사진 한 장을 받아 바꾼 사진 한 장을 돌려준다. 사진은 처리에만 쓰고 저장하지 않는다.
 *   cut    배경 지우기 (Bria, 약 25원) — 상품만 오린 투명 PNG
 *   sharp  선명하게 (SeedVR2 2배, 약 59원) — 상품 자체는 바꾸지 않음
 *   studio 스튜디오 사진으로 (그림 엔진 fullRender IMAGE_ENGINE, 2026-12-10 부터 GPT Image 2.5 Flare 약 93원) — AI 가 같은 상품을 다시 그림 (실제와 달라질 수 있음)
 * 지우개(물건 지우기)는 넣지 않음: 11-20 편집기 지우개를 품질 문제로 뺀 것과 같은 모델이라서.
 */
export const PHOTO_TOOLS = { cut: "photoCut", sharp: "photoSharp", studio: "photoStudio" } as const;
export type PhotoTool = keyof typeof PHOTO_TOOLS;

/** 돌려줄 사진 긴 변 (화면·포스터에 넉넉, 응답이 너무 커지지 않게) */
const OUT_MAX = 2400;

export function studioPrompt(): string {
  return [
    "Turn this phone photo into a clean, professional studio product photograph of the SAME item.",
    "Keep the item exactly as it is: the same shape and size ratio, the same container or plate, the same colors, layers, contents, toppings, garnish, labels and details. Do not beautify, replace or add anything to the item, and do not change how much of it there is.",
    "Place it on a seamless studio backdrop in a soft neutral or a light tint of the item's own main color, with soft, even studio lighting, a soft contact shadow under it, sharp focus and true-to-life color.",
    "Remove the clutter around it: hands, table mess, background objects and the room.",
    "No text, letters, logos, watermarks, people or extra props.",
  ].join("\n");
}

class PhotoEditError extends Error {}

async function toJpeg(buf: Buffer): Promise<string> {
  const out = await sharp(buf)
    .rotate()
    .resize({ width: OUT_MAX, height: OUT_MAX, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

/** image = data URL (jpeg·png·webp). 실패하면 PhotoEditError (부른 쪽이 크레딧을 돌려준다) */
export async function editPhoto(tool: PhotoTool, image: string): Promise<string> {
  const [, type = "image/jpeg", b64 = ""] = image.match(/^data:([^;]+);base64,(.+)$/) ?? [];
  if (!b64) throw new PhotoEditError("bad image");
  if (tool === "cut") {
    const png = await removeBackground(image);
    if (!png) throw new PhotoEditError("cut failed");
    return png;
  }
  if (tool === "sharp") {
    const { buf } = await upscaleImage(Buffer.from(b64, "base64"), type);
    return toJpeg(buf);
  }
  const src = Buffer.from(b64, "base64");
  const meta = await sharp(src)
    .metadata()
    .catch(() => null);
  const turned = (meta?.orientation ?? 1) >= 5;
  const width = (turned ? meta?.height : meta?.width) ?? 1024;
  const height = (turned ? meta?.width : meta?.height) ?? 1024;
  const url0 = await falClient()
    .storage.upload(new Blob([src], { type }))
    .catch(() => image);
  const res = await falClient().subscribe(FULL_MODEL, {
    input: enginePhotoInput(studioPrompt(), url0, width, height),
  });
  const url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new PhotoEditError("studio empty");
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new PhotoEditError("studio download");
  return toJpeg(Buffer.from(await r.arrayBuffer()));
}
