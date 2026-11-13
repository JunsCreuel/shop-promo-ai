import "server-only";
import sharp from "sharp";
import { AUTO_MODEL, getClient, isAiConfigured } from "@/lib/auto/analyze";
import { falClient } from "@/lib/auto/imageGen";
import type { Language } from "@/lib/locale/locales";
import { FEED_SIZE, feedTextsMatch } from "./feedImage";
import { PROMPTS } from "./prompts";

/**
 * ③-2 피드 이미지 마무리 렌더 (2026-11-13 사용자 선택 A "밑그림 + 마무리 렌더", 사유 "코드로만 그리면 너무 PPT 형식").
 * 브라우저가 그린 글자·색 밑그림(PNG) → Nano Banana Pro edit 가 광고 이미지로 다시 그림 → Claude 가 그림 속 글자를 읽어 입력값과 대조.
 * 다르면 한 번 더 그리고, 또 다르면 실패 (화면은 밑그림 그대로). 틀린 가격이 들어간 이미지는 내보내지 않는다.
 * 3D 배너용 lib/auto/finish.ts 는 고치지 않고 같은 모델 호출 방식만 따랐다 (지시문·대조 기준이 다름).
 */

export const FEED_RENDER_MODEL = "fal-ai/nano-banana-pro/edit";
/** 어림 원가 (fal 장당 $0.15, 글자 읽기 1회 약 $0.006) */
const RENDER_USD = 0.15;
const READ_USD = 0.006;

export type FeedRenderResult =
  | { ok: true; image: string; tries: number; checked: boolean; costUsd: number; ms: number }
  | { ok: false; reason: "text" | "api" | "empty"; tries: number; detail: { missing: string[]; extraNumbers: string[] } | null; costUsd: number; ms: number };

class RenderFail extends Error {
  constructor(public reason: "api" | "empty") {
    super(reason);
  }
}

async function render(prompt: string, src: string): Promise<Buffer> {
  let url = "";
  try {
    const res = await falClient().subscribe(FEED_RENDER_MODEL, { input: { prompt, image_urls: [src], aspect_ratio: "4:5", resolution: "2K", num_images: 1, output_format: "jpeg" } });
    url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  } catch (e) {
    const fe = e as { status?: number; message?: string };
    console.warn("[event/image] 렌더 실패", fe.status ?? "network", (fe.message ?? "").slice(0, 160));
    throw new RenderFail("api");
  }
  if (!/^https:\/\//.test(url)) throw new RenderFail("empty");
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!r?.ok) throw new RenderFail("api");
  // 인스타 규격 그대로 (1080×1350) — 비율이 조금 달라도 가운데 기준으로 채움
  return sharp(Buffer.from(await r.arrayBuffer()))
    .resize({ width: FEED_SIZE.width, height: FEED_SIZE.height, fit: "cover" })
    .jpeg({ quality: 90 })
    .toBuffer();
}

/** 그림 속 글자를 보이는 그대로 읽는다. 못 읽으면 null */
async function readTexts(jpg: Buffer, instruction: string): Promise<string[] | null> {
  try {
    const res = await getClient().messages.create({
      model: AUTO_MODEL,
      max_tokens: 1500,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpg.toString("base64") } },
            { type: "text", text: instruction },
          ],
        },
      ],
      output_config: { effort: "low", format: { type: "json_schema", schema: { type: "object", additionalProperties: false, required: ["texts"], properties: { texts: { type: "array", items: { type: "string" } } } } } },
    });
    if (res.stop_reason === "refusal") return null;
    const json = JSON.parse(res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("")) as { texts?: unknown };
    return Array.isArray(json.texts) ? json.texts.filter((t): t is string => typeof t === "string").slice(0, 30) : null;
  } catch {
    return null;
  }
}

/** 밑그림(PNG data URL) + 들어가야 할 글(서버가 저장된 행사에서 만든 것) → 마무리 이미지 (JPEG data URL) */
export async function renderFeedImage(input: { image: string; texts: string[]; language: Language }): Promise<FeedRenderResult> {
  const started = Date.now();
  const L = PROMPTS[input.language];
  let cost = 0;
  let tries = 0;
  let detail: { missing: string[]; extraNumbers: string[] } | null = null;
  const m = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(input.image);
  if (!m) return { ok: false, reason: "empty", tries, detail, costUsd: 0, ms: 0 };
  const src = await falClient()
    .storage.upload(new Blob([Buffer.from(m[2], "base64")], { type: m[1] }))
    .catch(() => input.image);
  const prompt = L.feedImagePrompt(input.texts);
  const canCheck = isAiConfigured();
  try {
    for (tries = 1; tries <= 2; tries++) {
      const jpg = await render(prompt, src);
      cost += RENDER_USD;
      const seen = canCheck ? await readTexts(jpg, L.FEED_IMAGE_READ) : null;
      if (canCheck) cost += READ_USD;
      // 읽기 자체가 안 되면(연결 문제 등) 막지 않는다 (3D 마무리 렌더와 같은 기준)
      const check = seen ? feedTextsMatch(input.texts, seen) : null;
      if (!check || check.ok) {
        return { ok: true, image: `data:image/jpeg;base64,${jpg.toString("base64")}`, tries, checked: Boolean(check), costUsd: cost, ms: Date.now() - started };
      }
      detail = { missing: check.missing, extraNumbers: check.extraNumbers };
      console.warn("[event/image] 글자가 입력값과 다름", tries, check.missing.length, check.extraNumbers.length);
    }
    return { ok: false, reason: "text", tries: 2, detail, costUsd: cost, ms: Date.now() - started };
  } catch (e) {
    return { ok: false, reason: e instanceof RenderFail ? e.reason : "api", tries, detail, costUsd: cost, ms: Date.now() - started };
  }
}
