import "server-only";
import sharp from "sharp";
import { falClient } from "./imageGen";
import { addGrain, checkTexts, fullPrompt, grainFor, readImageTexts, type FullAspect, type FullPromptInput } from "./fullRender";
import { meterFal } from "./costMeter";
import { bumpGenerated } from "@/lib/stats/generated";

/**
 * 그림 모델 비교 (관리자 시험 화면 전용): 손님 엔진과 같은 지시문 · 같은 밑그림을 다른 그림 모델에 넘겨 한 번만 그리고 글자를 대조한다.
 * 손님 엔진(fullRender)은 건드리지 않는다. 가격은 2026-12 fal 모델 페이지 기준 (밑그림 한 장 입력값 포함, 대략).
 */
export const COMPARE_MODELS = {
  gpt25: { id: "openai/gpt-image-2.5/flare/edit", label: "GPT Image 2.5 Flare", usd: 0.064 },
  nb2: { id: "fal-ai/nano-banana-2/edit", label: "Nano Banana 2", usd: 0.12 },
  seedream55: { id: "bytedance/seedream/v5.5/edit", label: "Seedream 5.5", usd: 0.0645 },
  nanoPro: { id: "fal-ai/nano-banana-pro/edit", label: "Nano Banana Pro (예전)", usd: 0.15 },
} as const;
export type CompareModel = keyof typeof COMPARE_MODELS;

/** 비율 → 픽셀 크기 (긴 변 2K 안팎, 16 의 배수) */
const SIZE: Record<FullAspect, { width: number; height: number }> = {
  "1:1": { width: 2048, height: 2048 },
  "4:5": { width: 1632, height: 2048 },
  "3:4": { width: 1536, height: 2048 },
  "16:9": { width: 2560, height: 1440 },
  "9:16": { width: 1440, height: 2560 },
  "21:9": { width: 2688, height: 1152 },
};

function modelInput(model: CompareModel, prompt: string, image: string, aspect: FullAspect): Record<string, unknown> {
  const base = { prompt, image_urls: [image], num_images: 1, output_format: "jpeg" };
  if (model === "nb2" || model === "nanoPro") return { ...base, aspect_ratio: aspect, resolution: "2K" };
  if (model === "gpt25") return { ...base, image_size: SIZE[aspect], quality: "high" };
  return { ...base, image_size: SIZE[aspect] };
}

async function upload(dataUrl: string): Promise<string> {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("image");
  return falClient()
    .storage.upload(new Blob([Buffer.from(m[2], "base64")], { type: m[1] }))
    .catch(() => dataUrl);
}

export type CompareResult = { model: string; label: string; image: string; ms: number; usd: number; checked: boolean; textOk: boolean | null; seen: string[]; missing: string[]; extraNumbers: string[]; priceIssues: string[]; readError?: string; prompt: string };

export async function compareRender(model: CompareModel, input: FullPromptInput & { image: string }): Promise<CompareResult> {
  const m = COMPARE_MODELS[model];
  const prompt = fullPrompt({ ...input, heroPhoto: false });
  // 걸린 시간 = 밑그림 올리기 + 그리기 + 글자 대조 (지금 모델 쪽 fullRender 한 번과 같은 범위)
  const t0 = Date.now();
  const src = await upload(input.image);
  const res = await falClient().subscribe(m.id, { input: modelInput(model, prompt, src, input.aspect) });
  meterFal(m.id);
  const url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new Error("empty");
  void bumpGenerated(1);
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error("download");
  const raw = await sharp(Buffer.from(await r.arrayBuffer())).resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  const grain = grainFor(input.look ?? "now");
  const jpg = grain ? await addGrain(raw, grain) : raw;
  const image = `data:image/jpeg;base64,${jpg.toString("base64")}`;
  const out = { model: m.id, label: m.label, image, usd: m.usd, prompt };
  const read = await readImageTexts(image);
  if (!read.texts) return { ...out, ms: Date.now() - t0, checked: false, textOk: null, seen: [], missing: [], extraNumbers: [], priceIssues: [], readError: read.error };
  const check = await checkTexts(input, read.texts);
  return { ...out, ms: Date.now() - t0, checked: true, textOk: check.ok, seen: read.texts, missing: check.missing, extraNumbers: check.extraNumbers, priceIssues: check.issues };
}
