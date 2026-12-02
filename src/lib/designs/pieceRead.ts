import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";
import { FieldPath } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";
import { getClient } from "@/lib/auto/analyze";
import { meterClaude } from "@/lib/auto/costMeter";
import { PIECE_STYLES, isPieceStyle, type PieceStyle } from "@/components/banner-editor/pieceText";
import { getDesign, readAsset } from "./designs";

/**
 * 예전 수정 사본의 글 조각 읽기 (P-025 ③, 2026-11-29 팀장 결정): 나누기 때 글 내용을 적기 전에 만든 사본은 meta.split.texts 가 없다.
 * 사장님이 그 조각을 처음 "글자 수정"할 때 한 번 작은 모델로 읽고(약 1~2원), 읽은 값을 사본에 남겨 다시 읽지 않는다 (글자가 없으면 빈 글로 남김).
 * 그림은 이 손님 사본의 저장소 조각만 읽는다 (아무 주소나 내려받지 않음).
 */
export const PIECE_READ_MODEL = "claude-haiku-5-5";

const PROMPT = `This image is one block of text cut out of a finished promotional poster (the background was removed).
Write text = the exact words printed in it, one printed line per line (separate lines with \\n), with the same spelling, numbers and symbols, nothing added, fixed or translated. If there are no readable letters, text = "".
style = the lettering look: "sans" (plain gothic), "bold" (very heavy or black gothic), "serif" (serif or myeongjo), "round" (rounded), "hand" (brush or handwriting), "display" (decorative).`;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["text", "style"],
  properties: { text: { type: "string" }, style: { type: "string", enum: [...PIECE_STYLES] } },
} as const;

/** 줄마다 다듬고 120자까지 (나누기 parseTargets 와 같은 규칙) */
function cleanText(v: unknown): string {
  return typeof v === "string" ? v.replace(/\r/g, "").split("\n").map((s) => s.trim()).filter(Boolean).join("\n").slice(0, 120) : "";
}

/** 투명 바탕 조각을 읽기 쉬운 바탕 위에: 글자가 밝으면 어두운 바탕, 어두우면 흰 바탕 */
async function onBoard(buf: Buffer): Promise<Buffer> {
  const img = sharp(buf).resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true }).ensureAlpha();
  const { data } = await img.clone().raw().toBuffer({ resolveWithObject: true });
  let sum = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    n++;
  }
  const light = n > 0 && sum / n > 150;
  return img.flatten({ background: light ? { r: 34, g: 34, b: 34 } : { r: 255, g: 255, b: 255 } }).png().toBuffer();
}

export async function readPieceText(user: SessionUser, id: string, layerId: string): Promise<{ text: string; style: PieceStyle | null }> {
  const d = await getDesign(user, id);
  const split = (d.meta as { split?: { texts?: Record<string, unknown>; styles?: Record<string, unknown> } } | undefined)?.split;
  const known = split?.texts?.[layerId];
  if (typeof known === "string") return { text: known, style: isPieceStyle(split?.styles?.[layerId]) ? (split?.styles?.[layerId] as PieceStyle) : null };
  const layer = (d.layers as { id?: unknown; kind?: unknown; src?: unknown }[]).find((l) => l?.id === layerId && l.kind === "image");
  const src = typeof layer?.src === "string" ? layer.src : "";
  const prefix = `/api/designs/${id}/asset/`;
  if (!src.startsWith(prefix)) throw new HttpError(404, "not_found", "이 조각을 찾을 수 없어요.");
  const asset = await readAsset(user, id, src.slice(prefix.length));
  if (!asset) throw new HttpError(404, "not_found", "이 조각을 찾을 수 없어요.");
  const png = await onBoard(asset.buf);
  let res: Anthropic.Message;
  try {
    res = await getClient().messages.create({
      model: PIECE_READ_MODEL,
      // haiku 5.5 는 기본으로 생각을 하고 그 토큰도 max_tokens 에 든다 → 넉넉히 + effort low (2026-12-03, 400 이면 JSON 이 잘릴 수 있음)
      max_tokens: 3000,
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/png", data: png.toString("base64") } }, { type: "text", text: PROMPT }] }],
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA as unknown as Record<string, unknown> } },
    });
  } catch (e) {
    console.warn("[designs/piece-text] API 오류", e instanceof Anthropic.APIError ? e.status : "network");
    throw new HttpError(502, "internal_error", "글자를 읽지 못했어요. 다시 눌러 주세요.");
  }
  meterClaude(PIECE_READ_MODEL, res.usage);
  let out: { text?: unknown; style?: unknown } = {};
  try {
    out = JSON.parse(res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""));
  } catch {
    throw new HttpError(502, "internal_error", "글자를 읽지 못했어요. 다시 눌러 주세요.");
  }
  const text = cleanText(out.text);
  const style = isPieceStyle(out.style) ? out.style : null;
  // 읽은 값은 사본에 남긴다 (조각 id 에 '-' 가 있어 FieldPath 로)
  await db
    .collection("designs")
    .doc(id)
    .update(new FieldPath("meta", "split", "texts", layerId), text, new FieldPath("meta", "split", "styles", layerId), style ?? "")
    .catch((e) => console.warn("[designs/piece-text] 저장 못 함", e instanceof Error ? e.constructor.name : "error"));
  return { text, style };
}
