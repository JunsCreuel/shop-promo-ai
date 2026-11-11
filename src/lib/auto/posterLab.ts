import "server-only";
import sharp from "sharp";
import { falClient } from "./imageGen";

/**
 * 포스터 시험 (2026-10-27 사용자 지시 "C 는 테스트 시안 보여줘"): 글씨까지 이미지 AI 가 포스터 한 장을 통째로 그리는 방식 비교.
 * 관리자만, 크레딧 없음. 결과는 서버가 받아 긴 변 1600px JPEG data URL 로 넘긴다 (화면 보안 규칙상 다른 사이트 그림을 바로 못 띄움, 저장하지 않음).
 * 모델: Seedream 4.5 (장당 $0.04) · Nano Banana Pro (장당 $0.15, 글씨 표현이 강점이라고 소개됨).
 */

export const LAB_MODELS = {
  seedream: { id: "fal-ai/bytedance/seedream/v4.5/text-to-image", label: "Seedream 4.5", usd: 0.04 },
  nanoPro: { id: "fal-ai/nano-banana-pro", label: "Nano Banana Pro", usd: 0.15 },
} as const;
export type LabModel = keyof typeof LAB_MODELS;

const SEEDREAM_SIZE = { "9:16": { width: 1440, height: 2560 }, "3:4": { width: 1728, height: 2304 }, "1:1": { width: 2048, height: 2048 } } as const;
export type LabAspect = keyof typeof SEEDREAM_SIZE;

export type LabBrief = { shop: string; industry: string; headline: string; sub: string; points: string[]; menus: string[]; offer: string; period: string; phone: string; mood: string };

const FORMAT: Record<LabAspect, string> = { "9:16": "tall vertical X-banner stand poster", "3:4": "vertical A2 store poster", "1:1": "square Instagram feed post" };

export function labPrompt(b: LabBrief, aspect: LabAspect): string {
  const q = (t: string) => `"${t.replace(/"/g, "'")}"`;
  const lines = [
    `Headline (largest): ${q(b.headline)}`,
    b.sub && `Subheadline: ${q(b.sub)}`,
    b.points.length ? `Check list items: ${b.points.map(q).join(", ")}` : "",
    b.menus.length ? `Price list (name and price): ${b.menus.map(q).join(", ")}` : "",
    b.offer && `Offer badge: ${q(b.offer)}`,
    b.period && `Period: ${q(b.period)}`,
    b.phone && `Phone (bottom band): ${q(b.phone)}`,
    `Shop name: ${q(b.shop)}`,
  ].filter(Boolean);
  return [
    `Design a finished, print-ready Korean promotional ${FORMAT[aspect]} for a local ${b.industry} shop, made by a top Korean advertising design studio in 2026.`,
    `Premium, polished commercial graphic design with a strong visual hierarchy, a real photographic hero image of what the shop actually offers, clean modern Korean typography (bold sans-serif headline, readable body text), tasteful graphic devices (bands, badges, check pills), generous but full layout. Mood: ${b.mood}.`,
    `Render ONLY the following Korean text, spelled exactly as written, crisp and legible, each item exactly once:`,
    ...lines,
    `Do not add any other words, no English filler text, no fake logos, no watermarks, no garbled letters.`,
  ].join("\n");
}

export async function runLab(model: LabModel, prompt: string, aspect: LabAspect, count: number): Promise<string[]> {
  const m = LAB_MODELS[model];
  const input =
    model === "seedream"
      ? { prompt, image_size: SEEDREAM_SIZE[aspect], num_images: count, enable_safety_checker: true }
      : { prompt, aspect_ratio: aspect, resolution: "2K", num_images: count, output_format: "jpeg" };
  const res = await falClient().subscribe(m.id, { input });
  const data = res.data as { images?: { url: string }[] };
  const urls = (data.images ?? []).map((i) => i.url).filter((u) => /^https:\/\//.test(u));
  const out = await Promise.all(
    urls.map(async (u) => {
      const r = await fetch(u);
      if (!r.ok) return null;
      const buf = Buffer.from(await r.arrayBuffer());
      const jpg = await sharp(buf).resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 86 }).toBuffer();
      return `data:image/jpeg;base64,${jpg.toString("base64")}`;
    }),
  );
  return out.filter((x): x is string => Boolean(x));
}

/**
 * 3D 마무리 렌더 시험 (2026-11-12 사용자 피드백 "코드로 그린 3D 는 파워포인트에 나올 법한 3D"):
 * 브라우저가 그린 3D 밑그림(글자 모양·자리가 정확)을 이미지 AI 가 받아 재질·조명·소품만 고급 3D 렌더로 다시 그린다.
 * 한글을 처음부터 쓰게 하지 않고 밑그림의 글자 모양을 그대로 지키라고 시킨다. 정보(가격·전화)는 화면이 평면 글자로 얹는다.
 * 모델: Seedream 4.5 edit (장당 $0.04) · Nano Banana Pro edit (장당 $0.15). 입력·출력은 X배너 윗부분 9:16.
 */
export const FINISH_MODELS = {
  seedream: { id: "fal-ai/bytedance/seedream/v4.5/edit", label: "Seedream 4.5", usd: 0.04 },
  nanoPro: { id: "fal-ai/nano-banana-pro/edit", label: "Nano Banana Pro", usd: 0.15 },
} as const;
export type FinishModel = keyof typeof FINISH_MODELS;

export const FINISH_STYLES = {
  balloon: "soft inflated balloon-like lettering: thick, puffy, rounded volume as if filled with air, glossy foil / vinyl balloon material with crisp specular highlights",
  glossy: "thick chunky lettering molded from glossy plastic with rounded beveled edges, clearcoat reflections and soft studio highlights",
  clay: "thick lettering sculpted from soft matte silicone or clay with gently rounded edges, velvety shading and a subtle subsurface glow",
} as const;
export type FinishStyle = keyof typeof FINISH_STYLES;

export function finishPrompt(texts: string[], style: FinishStyle, industry: string): string {
  const q = (t: string) => `"${t.replace(/"/g, "'")}"`;
  return [
    "This image is a rough 3D blockout of the top part of a Korean shop promotional banner. Re-render it as a finished, premium 3D advertising key visual, as if modeled and rendered by a professional 3D artist in Cinema 4D with Octane: global illumination, soft area lights, realistic materials, soft contact shadows, gentle depth.",
    "Keep the composition exactly: the same camera, the same position, size, tilt and color of every element, and the same background color.",
    `The image contains these texts as 3D letters: ${texts.map(q).join(", ")}. Keep every Korean letter and every number EXACTLY as drawn in the input: identical glyph shapes, strokes, order and spacing. Do not redraw them as different characters, do not translate them, do not add or remove any character.`,
    `Lettering look: ${FINISH_STYLES[style]}.`,
    `Upgrade the simple objects (the ${industry} prop, the round badge plate, the ring and the small floating shapes) into detailed, beautifully modeled stylized 3D objects with rich realistic materials. Keep each object in its place, at its size and in its color.`,
    "Keep the lowest part of the image as clean, empty background (information text is placed there afterwards).",
    "Do not add any other text, logos, watermarks, people or frames.",
  ].join("\n");
}

/** 밑그림(JPEG data URL, 9:16) → 마무리 렌더 1장 (JPEG data URL, 긴 변 2560px 이하) */
export async function runFinish(model: FinishModel, prompt: string, image: string): Promise<string[]> {
  const m = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(image);
  if (!m) throw new Error("image");
  const fal = falClient();
  // 큰 그림은 fal 저장소에 올려 주소로 넘긴다 (안 되면 data URI 그대로)
  const src = await fal.storage.upload(new Blob([Buffer.from(m[2], "base64")], { type: m[1] })).catch(() => image);
  const input =
    model === "seedream"
      ? { prompt, image_urls: [src], image_size: { width: 1440, height: 2560 }, num_images: 1, enable_safety_checker: true }
      : { prompt, image_urls: [src], aspect_ratio: "9:16", resolution: "2K", num_images: 1, output_format: "jpeg" };
  const res = await fal.subscribe(FINISH_MODELS[model].id, { input });
  const urls = ((res.data as { images?: { url: string }[] }).images ?? []).map((i) => i.url).filter((u) => /^https:\/\//.test(u));
  const out = await Promise.all(
    urls.map(async (u) => {
      const r = await fetch(u);
      if (!r.ok) return null;
      const jpg = await sharp(Buffer.from(await r.arrayBuffer())).resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
      return `data:image/jpeg;base64,${jpg.toString("base64")}`;
    }),
  );
  return out.filter((x): x is string => Boolean(x));
}
