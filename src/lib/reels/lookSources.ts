import "server-only";
import { AUTO_MODEL, getClient } from "@/lib/auto/analyze";
import { meterClaude } from "@/lib/auto/costMeter";
import type { Brief } from "./brief";
import { LOOK_SCHEMA, lookAsk, tidyLook, type LookInput, type Seen } from "./look";

/** 원본 화면을 보고 무엇이 보이는지 · 어떤 궁금한 점을 풀어 주는지 적는다. 화면은 저장하지 않는다 */
export async function lookSources(b: Brief, sources: readonly LookInput[]): Promise<Seen[]> {
  const res = await getClient().messages.create({
    model: AUTO_MODEL,
    max_tokens: 6000,
    messages: [
      {
        role: "user",
        content: [
          ...sources.flatMap((s) => [
            { type: "text" as const, text: `원본 id: ${s.id} (${s.kind === "photo" ? "사진" : `동영상 ${s.length}초`})` },
            ...s.frames.flatMap((f) => [...(s.kind === "video" ? [{ type: "text" as const, text: `${f.at}초` }] : []), { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: f.jpeg } }]),
          ]),
          { type: "text" as const, text: lookAsk(b, sources) },
        ],
      },
    ],
    output_config: { effort: "low", format: { type: "json_schema", schema: LOOK_SCHEMA } },
  });
  meterClaude(AUTO_MODEL, res.usage);
  if (res.stop_reason === "max_tokens") {
    console.warn("[reels/look] max_tokens");
    return [];
  }
  const out = res.content.flatMap((c) => (c.type === "text" ? [c.text] : [])).join("");
  return out ? tidyLook(JSON.parse(out), b, sources) : [];
}
