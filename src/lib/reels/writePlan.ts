import "server-only";
import { AUTO_MODEL, getClient } from "@/lib/auto/analyze";
import { meterClaude } from "@/lib/auto/costMeter";
import { REEL_SCHEMA, reelAsk } from "./ask";
import { tidyPlan, type ReelOrder, type ReelPlan } from "./plan";

/** 알릴 내용 → 릴스 구성 (제목 · 장면 자막 · 인스타 글). 답이 잘리거나 비면 null */
export async function writeReelPlan(order: ReelOrder): Promise<ReelPlan | null> {
  const res = await getClient().messages.create({
    model: AUTO_MODEL,
    max_tokens: 4000,
    messages: [{ role: "user", content: reelAsk(order) }],
    output_config: { effort: "low", format: { type: "json_schema", schema: REEL_SCHEMA } },
  });
  meterClaude(AUTO_MODEL, res.usage);
  if (res.stop_reason === "max_tokens") {
    console.warn("[reels] max_tokens");
    return null;
  }
  const out = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  return out ? tidyPlan(JSON.parse(out), order) : null;
}
