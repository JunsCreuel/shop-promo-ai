import "server-only";
import sharp from "sharp";
import { slotImage } from "@/lib/designs/designs";
import type { SessionUser } from "@/lib/types";

/** 손님 디자인의 시안 그림을 긴 변 768 로 (글 AI 에 보이는 값, 한 번 약 1~2원 더). 못 읽거나 주인이 아니면 undefined */
export async function draftImage(
  user: SessionUser,
  designId?: string,
  slot?: number,
): Promise<{ data: string; type: "image/jpeg" } | undefined> {
  if (!designId || slot === undefined) return undefined;
  try {
    const img = await slotImage(user, designId, slot);
    if (!img) return undefined;
    const buf = await sharp(img.buf)
      .resize(768, 768, { fit: "inside" })
      .jpeg({ quality: 80 })
      .toBuffer();
    return { data: buf.toString("base64"), type: "image/jpeg" };
  } catch {
    return undefined;
  }
}
