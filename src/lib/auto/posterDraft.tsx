import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { newClaudeClient } from "@/lib/ai/claudeClient";
import { bumpGenerated } from "@/lib/stats/generated";
import { AUTO_MODEL } from "./analyze";
import { meterClaude, meterFal } from "./costMeter";
import { checkTexts, engineInput, readImageTexts } from "./fullRender";
import { falClient } from "./imageGen";
import { loadOgFont, type OgFont } from "./ogFont";
import { DESIGN_JSON, DIRECTOR_SYSTEM, orderBrief, parseDesign, posterPrompt, POSTER_REFS, type Design, type PosterOrder } from "./posterDirector";

/**
 * 기초 시안 한 장: Claude 가 설계서를 쓰고 → 실제 서체로 제목 글자를 그려 → GPT Image 2.6 Sunburst 가 한 번에 그리고 → 글자를 대조한다.
 * 글자가 틀리면 같은 설계서로 한 번 더 그린다. 로고와 마무리는 디자이너가 한다.
 */
export const POSTER_MODEL = "openai/gpt-image-2.6/sunburst/edit";

let claude: Anthropic | null = null;
const api = () => (claude ??= newClaudeClient({ timeout: 60_000 }));

export async function writeDesign(o: PosterOrder): Promise<Design> {
  for (let i = 0; i < 2; i++) {
    const res = await api().messages.create({
      model: AUTO_MODEL,
      max_tokens: 6000,
      system: DIRECTOR_SYSTEM,
      messages: [{ role: "user", content: orderBrief(o) }],
      output_config: { effort: "low", format: { type: "json_schema", schema: DESIGN_JSON as unknown as Record<string, unknown> } },
    });
    meterClaude(AUTO_MODEL, res.usage);
    if (res.stop_reason === "max_tokens") console.warn("[poster] 설계서가 잘림 (max_tokens)", res.usage.output_tokens);
    const design = parseDesign(res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""), o);
    if (design) return design;
  }
  throw new Error("poster_design");
}

/** 제목 글자 그림 (흰 바탕에 검은 글자). 그림 모델이 이 글자 모양을 그대로 옮긴다 */
export async function letteringImage(lines: string[], font: OgFont): Promise<Buffer> {
  const size = 220;
  const longest = Math.max(...lines.map((l) => [...l].length));
  const res = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 60, background: "#ffffff", color: "#1c1a18", fontFamily: "Headline", fontSize: size, lineHeight: 1.22 }}>
        {lines.map((l, i) => (
          <div key={i} style={{ display: "flex", whiteSpace: "nowrap" }}>
            {l}
          </div>
        ))}
      </div>
    ),
    { width: Math.ceil(longest * size * 1.05 + 120), height: Math.ceil(lines.length * size * 1.22 + 120), fonts: [{ name: "Headline", data: await loadOgFont(font), weight: 700, style: "normal" }] },
  );
  return sharp(Buffer.from(await res.arrayBuffer())).trim({ background: "#ffffff" }).extend({ top: 60, bottom: 60, left: 60, right: 60, background: "#ffffff" }).png().toBuffer();
}

const refImage = (file: string) => readFile(path.join(process.cwd(), "src/lib/auto/posterRefs", file)).then((b) => sharp(b).jpeg({ quality: 92 }).toBuffer());
const upload = (buf: Buffer, type: string) => falClient().storage.upload(new Blob([new Uint8Array(buf)], { type }));

async function render(prompt: string, urls: string[], o: PosterOrder): Promise<Buffer> {
  const res = await falClient().subscribe(POSTER_MODEL, { input: engineInput(prompt, o.aspect, urls) });
  meterFal(POSTER_MODEL);
  const url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new Error("empty");
  void bumpGenerated(1);
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error("download");
  return sharp(Buffer.from(await r.arrayBuffer())).jpeg({ quality: 92 }).toBuffer();
}

export type PosterDraft = { image: Buffer; design: Design; tries: number; textOk: boolean };

/** texts = 그림에 꼭 있어야 하는 글 (대조용). design 을 주면 설계서를 새로 쓰지 않는다 */
export async function drawPoster(o: PosterOrder, texts: string[], design?: Design): Promise<PosterDraft> {
  const d = design ?? (await writeDesign(o));
  const refs = POSTER_REFS[o.industryId] ?? [];
  const [lettering, ...looks] = await Promise.all([letteringImage(d.headlineLines, d.font), ...refs.map(refImage)]);
  const urls = await Promise.all([...looks.map((b) => upload(b, "image/jpeg")), upload(lettering, "image/png")]);
  const prompt = posterPrompt(o, d, refs.length);
  let last: PosterDraft | null = null;
  for (let tries = 1; tries <= 2; tries++) {
    const image = await render(prompt, urls, o);
    const read = await readImageTexts(`data:image/jpeg;base64,${image.toString("base64")}`);
    const check = read.texts ? await checkTexts({ texts, price: o.price, was: o.was }, read.texts) : null;
    last = { image, design: d, tries, textOk: check?.ok === true };
    // 글자를 읽지 못한 것은 그림 탓이 아니라서 다시 그리지 않는다
    if (!check || check.ok) break;
  }
  return last as PosterDraft;
}
