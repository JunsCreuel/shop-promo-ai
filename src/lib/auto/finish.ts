import "server-only";
import sharp from "sharp";
import { falClient } from "./imageGen";
import { AUTO_MODEL, getClient, isAiConfigured } from "./analyze";

/**
 * 3D 마무리 렌더 (2026-11-12 사용자 결정 "나노 바나나 프로로 고정"):
 * 브라우저가 그린 3D 밑그림(글자 모양·자리가 정확)을 이미지 AI 가 받아 재질·조명·소품만 고급 3D 렌더로 다시 그린다.
 * 한글을 처음부터 쓰게 하지 않고 밑그림의 글자 모양을 그대로 지키라고 시키고, 받은 그림의 글자를 다시 읽어 맞는지 대조한다.
 * 틀리면 한 번 더 그리고, 그래도 틀리면 실패로 돌려보낸다 (틀린 글자가 들어간 배너를 내보내지 않는다 — 화면은 밑그림 그대로 둔다).
 * 모델: Nano Banana Pro edit (장당 $0.15 ≈ 210원). 글자 대조는 Claude 가 그림을 읽는다 (약 8원).
 */

export const FINISH_MODEL = "fal-ai/nano-banana-pro/edit";
export const FINISH_ASPECTS = ["9:16", "3:4", "1:1"] as const;
export type FinishAspect = (typeof FINISH_ASPECTS)[number];

export const FINISH_STYLES = {
  balloon: "soft inflated balloon-like lettering: thick, puffy, rounded volume as if filled with air, glossy foil / vinyl balloon material with crisp specular highlights",
  glossy: "thick chunky lettering molded from glossy plastic with rounded beveled edges, clearcoat reflections and soft studio highlights",
  clay: "thick lettering sculpted from soft matte silicone or clay with gently rounded edges, velvety shading and a subtle subsurface glow",
} as const;
export type FinishStyle = keyof typeof FINISH_STYLES;

const FORMAT: Record<FinishAspect, string> = { "9:16": "the top part of a tall Korean shop promotional X-banner", "3:4": "a Korean shop promotional poster", "1:1": "a square Korean shop promotional post" };

/** 등장 인물을 그리는 느낌: 3D 캐릭터(장면과 같은 그림체) / 실사 */
export type PersonLook = "3d" | "real";
const PERSON_LOOK: Record<PersonLook, string> = {
  "3d": "in the same premium stylized 3D look as the rest of the image, like a character or object from a high-end 3D animated film",
  real: "photorealistically, like a real model photographed in soft studio light, blended naturally into the 3D scene",
};
/** 사장님이 넣고 싶다고 한 것(사람·물건 등)을 지시문에 넣을 수 있게 다듬는다 (따옴표·줄바꿈 빼고 120자까지) */
export const cleanPerson = (t: string) => t.replace(/["\n\r]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);

/**
 * 마무리 렌더 지시문. person 을 주면 업종 소품 자리에 그것(사람·동물·물건 등, 2026-11-12 "등장 인물만이 아니라 넣고 싶은 오브제")을 그려 넣는다 (2026-11-12 사용자 선택:
 * "등장 인물" 칸이 3D 배너에서 무시되던 것 → 3D 마무리에서 사람 그리기). 글자·숫자는 가리지 않게.
 */
export function finishPrompt(texts: string[], style: FinishStyle, industry: string, aspect: FinishAspect = "9:16", person = "", personLook: PersonLook = "3d"): string {
  const q = (t: string) => `"${t.replace(/"/g, "'")}"`;
  const who = cleanPerson(person);
  return [
    `This image is a rough 3D blockout of ${FORMAT[aspect]}. Re-render it as a finished, premium 3D advertising key visual, as if modeled and rendered by a professional 3D artist in Cinema 4D with Octane: global illumination, soft area lights, realistic materials, soft contact shadows, gentle depth.`,
    "Keep the composition exactly: the same camera, the same position, size, tilt and color of every element.",
    "Keep the background exactly as in the input: the same hue, brightness and soft gradient. Do not turn it grey, beige or any other color, and do not add a floor, a wall texture or a vignette.",
    `The image contains these texts as 3D letters: ${texts.map(q).join(", ")}. Keep every Korean letter and every number EXACTLY as drawn in the input: identical glyph shapes, strokes, order and spacing. Do not redraw them as different characters, do not translate them, do not add or remove any character.`,
    `Lettering look: ${FINISH_STYLES[style]}.`,
    who
      ? `Replace the ${industry} prop with this as the hero of the visual: ${who}. (This is a description of what to draw, not text to draw.) Render it ${PERSON_LOOK[personLook]}, full of life, filling the space around where the prop was. Place it beside or behind the round badge and the 3D number so that every letter and number stays fully visible; it must not cover or touch any letter.`
      : "",
    `Upgrade the simple objects (${who ? "" : `the ${industry} prop, `}the round badge plate, the ring and the small floating shapes) into detailed, beautifully modeled stylized 3D objects with rich realistic materials. Keep each object in its place, at its size and in its color.`,
    "Keep every empty area of the image as clean, empty background (information text is placed there afterwards).",
    who ? "Do not add any other text, logos, watermarks or frames, and no other people or main objects." : "Do not add any other text, logos, watermarks, people or frames.",
  ]
    .filter(Boolean)
    .join("\n");
}

/** 받은 그림에서 읽은 글(seen)에 넣으라고 한 글(expected)이 모두 그대로 있는지. 띄어쓰기·줄 나눔은 보지 않는다 */
export function sameText(expected: string[], seen: string[]): boolean {
  const norm = (t: string) => t.normalize("NFC").replace(/\s+/g, "");
  const lines = seen.map(norm);
  const joined = lines.join("");
  return expected.map(norm).filter(Boolean).every((e) => lines.some((l) => l.includes(e)) || joined.includes(e));
}

export class FinishError extends Error {
  constructor(public kind: "text" | "api" | "empty", public code = "") {
    super(kind);
  }
}

async function render(prompt: string, src: string, aspect: FinishAspect): Promise<Buffer> {
  let url = "";
  try {
    const res = await falClient().subscribe(FINISH_MODEL, { input: { prompt, image_urls: [src], aspect_ratio: aspect, resolution: "2K", num_images: 1, output_format: "jpeg" } });
    url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  } catch (e) {
    const fe = e as { status?: number; message?: string };
    console.warn("[auto/finish] 렌더 실패", fe.status ?? "network", (fe.message ?? "").slice(0, 160));
    throw new FinishError("api", String(fe.status ?? "net"));
  }
  if (!/^https:\/\//.test(url)) throw new FinishError("empty");
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!r?.ok) throw new FinishError("api", "download");
  return sharp(Buffer.from(await r.arrayBuffer())).resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
}

/** 그림 속 입체 글자를 그대로 읽는다 (넣으라고 한 글은 알려 주지 않는다 — 기대하는 대로 읽어 버리지 않게). 못 읽으면 null */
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
            { type: "text", text: "이 그림에는 입체 글자로 된 한글·숫자 문구가 몇 줄 있습니다. 보이는 글자를 위에서 아래 순서로, 줄마다 하나씩 그대로 옮겨 적어 주세요. 뜻이 통하게 고치거나 추측하지 말고 보이는 모양 그대로 적습니다. 글자가 뭉개지거나 없는 글자처럼 보이면 그 자리에 ? 를 씁니다." },
          ],
        },
      ],
      output_config: { effort: "low", format: { type: "json_schema", schema: { type: "object", additionalProperties: false, required: ["texts"], properties: { texts: { type: "array", items: { type: "string" } } } } } },
    });
    if (res.stop_reason === "refusal") return null;
    const json = JSON.parse(res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("")) as { texts?: unknown };
    return Array.isArray(json.texts) ? json.texts.filter((t): t is string => typeof t === "string").slice(0, 12) : null;
  } catch {
    return null;
  }
}

/** feature = 사장님이 넣고 싶다고 한 것 (분석의 design.feature, 영어). 있으면 소품 자리에 3D 그림체로 */
export type FinishInput = { image: string; texts: string[]; aspect: FinishAspect; style: FinishStyle; industry: string; feature?: string };

/** 밑그림(data URL) → 마무리 렌더 (JPEG data URL). 글자가 두 번 다 틀리면 FinishError("text") */
export async function finishRender(input: FinishInput): Promise<{ image: string; tries: number; checked: boolean }> {
  const m = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(input.image);
  if (!m) throw new FinishError("empty");
  // 큰 그림은 fal 저장소에 올려 주소로 넘긴다 (안 되면 data URI 그대로)
  const src = await falClient().storage.upload(new Blob([Buffer.from(m[2], "base64")], { type: m[1] })).catch(() => input.image);
  const prompt = finishPrompt(input.texts, input.style, input.industry, input.aspect, input.feature ?? "", "3d");
  const canCheck = isAiConfigured();
  for (let tries = 1; tries <= 2; tries++) {
    const jpg = await render(prompt, src, input.aspect);
    const seen = canCheck ? await readTexts(jpg) : null;
    // 읽기가 안 되면(연결 문제 등) 막지 않는다. 읽었는데 다르면 다시 그린다
    if (!seen || sameText(input.texts, seen)) return { image: `data:image/jpeg;base64,${jpg.toString("base64")}`, tries, checked: Boolean(seen) };
    console.warn("[auto/finish] 글자가 밑그림과 다름", tries, input.texts.length, seen.length);
  }
  throw new FinishError("text");
}
