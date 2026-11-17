import "server-only";
import sharp from "sharp";
import { falClient } from "./imageGen";
import { AUTO_MODEL, getClient, isAiConfigured } from "./analyze";
import { feedTextsMatch } from "@/lib/event/feedImage";

/**
 * 전체 렌더 시험 (2026-11-17 사용자 지시 "코드 배치 말고 우리도 렌더 형식으로 한번 가 보자", 관리자 /admin/lab 에서만).
 * 지금 만들기 흐름은 코드가 글자·상자를 배치하고 위쪽 3D 장면만 이미지 AI 가 다시 그린다 → 정보 영역이 평평해 "PPT 같다".
 * 여기서는 코드가 그린 평평한 밑그림(글자 내용·자리만 잡음) 한 장 전체를 이미지 AI 가 광고 이미지로 다시 그린다.
 * 글자 지키기는 행사 세트 피드 이미지와 같은 방식: 받은 그림의 글자를 Claude 가 읽어(넣은 글은 알려 주지 않음) 대조 —
 * 넣은 글이 모두 있고 넣지 않은 숫자가 새로 생기지 않아야 통과. 틀리면 한 번 더 그린다.
 * 시험 화면이라 두 번 다 틀려도 마지막 그림과 무엇이 틀렸는지를 돌려준다 (실제 흐름에 넣을 때는 실패로 막아야 함).
 * 모델: Nano Banana Pro edit (장당 $0.15 ≈ 210원) + 글자 읽기 약 8원.
 */

export const FULL_MODEL = "fal-ai/nano-banana-pro/edit";
export const FULL_ASPECTS = ["1:1", "4:5"] as const;
export type FullAspect = (typeof FULL_ASPECTS)[number];

/** 그림 방향 (일반적인 광고 연출 세 가지. 다른 서비스의 그림·문구를 따라 그리지 않는다) */
export const FULL_ARTS = {
  photo:
    "Art direction: a premium commercial photography advertisement. A real photographic scene fills the whole frame: the hero shot in soft natural window light with shallow depth of field, on real surfaces (wood, linen, stone, ceramic), with gentle shadows. The flat background color becomes the tonal mood of the photograph. Keep calm, uncluttered space behind the text so it reads clearly.",
  collage:
    "Art direction: a lively editorial collage. A photographic or painterly scenic background that suits the subject, the hero as a large cut-out with a clean white sticker outline overlapping the layout, soft paper-cut shapes in the palette color, and a few small hand-drawn doodle accents (sparkles, short strokes, one curved arrow). The headline letters may carry a subtle texture taken from the scene.",
  render3d:
    "Art direction: a premium stylized 3D render, as if modeled and rendered in Cinema 4D with Octane: the hero as a beautifully modeled 3D object with rich realistic materials, soft area lights, soft contact shadows, a clean gradient backdrop in the palette color, and the headline as thick, soft, rounded 3D letters.",
} as const;
export type FullArt = keyof typeof FULL_ARTS;

const FORMAT: Record<FullAspect, string> = { "1:1": "a square (1:1)", "4:5": "a vertical (4:5)" };
const clean = (t: string, max: number) => t.replace(/["\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function fullPrompt(input: { texts: string[]; art: FullArt; subject: string; industry: string; aspect: FullAspect }): string {
  const q = (t: string) => `"${t.replace(/"/g, "'")}"`;
  const subject = clean(input.subject, 200);
  const industry = clean(input.industry, 60) || "local shop";
  return [
    `This image is a flat typographic layout draft of ${FORMAT[input.aspect]} Korean promotional image for a ${industry}.`,
    "Re-design the WHOLE image into one finished, premium advertising image, at the level of a top Korean advertising design studio in 2026. It must look like a single designed and photographed or rendered piece, not like text boxes placed on top of a picture.",
    FULL_ARTS[input.art],
    subject
      ? `The hero of the image: ${subject}. (This is a description of what to depict, not text to draw.) Make it large and appealing in the open area of the layout. It may fill the frame behind the layout, but it must not cover any text.`
      : `Choose one clear hero subject that this ${industry} actually sells or offers, and make it large and appealing in the open area of the layout. It must not cover any text.`,
    `The image contains these texts: ${input.texts.map(q).join(", ")}. Keep every Korean letter and every number EXACTLY: the same characters in the same order, each text exactly once, fully legible with strong contrast, in roughly the same position and relative size as in the draft (the headline stays the largest text).`,
    "You may restyle the lettering to fit the art direction (weight, subtle texture, soft shadow, thin outline) and let the scene's light fall on it, but do not redraw any letter as a different character, do not translate, do not add or remove any character.",
    "Keep the band at the bottom that holds the shop name and the price. A price drawn with a strike-through line stays struck through; the main price stays large.",
    "Do not add any other text, numbers, prices, percentages, dates, logos, watermarks or badges. Packaging and labels in the scene stay blank or abstract, with no readable words or brand names.",
    "No people unless the hero description asks for one.",
  ].join("\n");
}

const READ =
  "이 그림에 보이는 한글·숫자·기호 글자를 모두, 위에서 아래 순서로 줄마다 하나씩 보이는 모양 그대로 옮겨 적어 주세요. 가운데 줄이 그어진 가격도 적습니다. 뜻이 통하게 고치거나 추측하지 말고, 뭉개져 알아볼 수 없는 글자는 그 자리에 ? 를 씁니다.";

/** 그림 속 글자를 그대로 읽는다 (넣으라고 한 글은 알려 주지 않는다). 못 읽으면 null */
async function readTexts(jpg: Buffer): Promise<string[] | null> {
  try {
    const small = await sharp(jpg).resize({ width: 1568, height: 1568, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
    const res = await getClient().messages.create({
      model: AUTO_MODEL,
      max_tokens: 1500,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: small.toString("base64") } },
            { type: "text", text: READ },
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

async function render(prompt: string, src: string, aspect: FullAspect): Promise<Buffer> {
  const res = await falClient().subscribe(FULL_MODEL, { input: { prompt, image_urls: [src], aspect_ratio: aspect, resolution: "2K", num_images: 1, output_format: "jpeg" } });
  const url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new Error("empty");
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error("download");
  return sharp(Buffer.from(await r.arrayBuffer())).resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
}

export type FullResult = {
  image: string;
  /** 그린 횟수 (1~2) */
  tries: number;
  /** 글자를 읽어 대조했는지 (읽기가 안 됐으면 false) */
  checked: boolean;
  /** 글자·숫자가 밑그림과 같은지 (대조하지 못했으면 null) */
  textOk: boolean | null;
  /** 그림에서 읽은 글 */
  seen: string[];
  /** 그림에 없는 글 · 새로 생긴 숫자 */
  missing: string[];
  extraNumbers: string[];
};

/** 밑그림(data URL) → 한 장 전체를 다시 그린 그림. 글자가 틀리면 한 번 더 그리고, 마지막 결과와 대조 내용을 돌려준다 */
export async function fullRender(input: { image: string; texts: string[]; art: FullArt; subject: string; industry: string; aspect: FullAspect }): Promise<FullResult & { prompt: string }> {
  const m = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(input.image);
  if (!m) throw new Error("image");
  const fal = falClient();
  // 큰 그림은 fal 저장소에 올려 주소로 넘긴다 (안 되면 data URI 그대로)
  const src = await fal.storage.upload(new Blob([Buffer.from(m[2], "base64")], { type: m[1] })).catch(() => input.image);
  const prompt = fullPrompt(input);
  const canCheck = isAiConfigured();
  let last: FullResult | null = null;
  for (let tries = 1; tries <= 2; tries++) {
    const jpg = await render(prompt, src, input.aspect);
    const image = `data:image/jpeg;base64,${jpg.toString("base64")}`;
    const seen = canCheck ? await readTexts(jpg) : null;
    if (!seen) return { image, tries, checked: false, textOk: null, seen: [], missing: [], extraNumbers: [], prompt };
    const match = feedTextsMatch(input.texts, seen);
    last = { image, tries, checked: true, textOk: match.ok, seen, missing: match.missing, extraNumbers: match.extraNumbers };
    if (match.ok) break;
  }
  return { ...(last as FullResult), prompt };
}
