import "server-only";
import sharp from "sharp";
import { falClient } from "./imageGen";
import { bumpGenerated } from "@/lib/stats/generated";

/**
 * 포스터 시험 (2026-10-27 사용자 지시 "C 는 테스트 시안 보여줘"): 글씨까지 이미지 AI 가 포스터 한 장을 통째로 그리는 방식 비교.
 * 관리자만, 크레딧 없음. 결과는 서버가 받아 긴 변 1600px JPEG data URL 로 넘긴다 (화면 보안 규칙상 다른 사이트 그림을 바로 못 띄움, 저장하지 않음).
 * 모델: Seedream 4.5 (장당 $0.04) · Nano Banana Pro (장당 $0.15, 글씨 표현이 강점이라고 소개됨).
 */

export const LAB_MODELS = {
  seedream: {
    id: "fal-ai/bytedance/seedream/v4.5/text-to-image",
    label: "Seedream 4.5",
    usd: 0.04,
  },
  nanoPro: { id: "fal-ai/nano-banana-pro", label: "Nano Banana Pro", usd: 0.15 },
} as const;
export type LabModel = keyof typeof LAB_MODELS;

const SEEDREAM_SIZE = {
  "9:16": { width: 1440, height: 2560 },
  "3:4": { width: 1728, height: 2304 },
  "1:1": { width: 2048, height: 2048 },
} as const;
export type LabAspect = keyof typeof SEEDREAM_SIZE;

export type LabBrief = {
  shop: string;
  industry: string;
  headline: string;
  sub: string;
  points: string[];
  menus: string[];
  offer: string;
  period: string;
  phone: string;
  mood: string;
};

const FORMAT: Record<LabAspect, string> = {
  "9:16": "tall vertical X-banner stand poster",
  "3:4": "vertical A2 store poster",
  "1:1": "square Instagram feed post",
};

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

export async function runLab(
  model: LabModel,
  prompt: string,
  aspect: LabAspect,
  count: number,
): Promise<string[]> {
  const m = LAB_MODELS[model];
  const input =
    model === "seedream"
      ? {
          prompt,
          image_size: SEEDREAM_SIZE[aspect],
          num_images: count,
          enable_safety_checker: true,
        }
      : {
          prompt,
          aspect_ratio: aspect,
          resolution: "2K",
          num_images: count,
          output_format: "jpeg",
        };
  const res = await falClient().subscribe(m.id, { input });
  const data = res.data as { images?: { url: string }[] };
  const urls = (data.images ?? []).map((i) => i.url).filter((u) => /^https:\/\//.test(u));
  void bumpGenerated(urls.length);
  const out = await Promise.all(
    urls.map(async (u) => {
      const r = await fetch(u);
      if (!r.ok) return null;
      const buf = Buffer.from(await r.arrayBuffer());
      const jpg = await sharp(buf)
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 86 })
        .toBuffer();
      return `data:image/jpeg;base64,${jpg.toString("base64")}`;
    }),
  );
  return out.filter((x): x is string => Boolean(x));
}
