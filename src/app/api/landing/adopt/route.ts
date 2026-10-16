import { NextResponse } from "next/server";
import { getGeneration, setLandingSlots, type AdoptTextInput } from "@/lib/db";
import { handleRouteError, HttpError } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { readEditRequest } from "@/lib/templates/api";
import { checkSlotText, findSlot, isSameCopy } from "@/lib/templates/editing";
import { candidatesFromGeneration } from "@/lib/templates/generationOutputs";
import { adoptRequestSchema } from "@/lib/templates/requests";
import { DEFAULT_TEMPLATE_ID } from "@/lib/templates/slots";
import { landingSlotsForShop } from "@/lib/templates/view";
import { kstDate } from "@/lib/utils/time";

/**
 * POST /api/landing/adopt — AI 후보 고르기 (한 칸 또는 여러 칸)
 * 요청: { shopId, generationId, picks: [{ slotId, text }] }
 * 응답: { ok: true, saved: ["hero.headline", ...] }
 *
 * 화면이 보낸 문구를 그대로 믿지 않는다: 이 가게의 그 생성 기록(P1·P2, 또는 공개 전 검사 P9 의 제안)에
 * 정말 있는 후보일 때만 source "ai" 로 저장한다. 직접 쓴 문구는 /api/landing/slot (source "owner").
 */
export async function POST(request: Request) {
  try {
    const { shop, body } = await readEditRequest(request, adoptRequestSchema);

    // 생성 기록은 shops/{shopId}/generations 아래에서만 찾는다 → 다른 가게의 기록은 쓸 수 없다
    const generation = await getGeneration(shop.id, body.generationId);
    if (!generation) throw new HttpError(404, "not_found", "고른 문구를 찾을 수 없어요. 문구를 다시 만들어 주세요.");

    const slotDefs = landingSlotsForShop(shop, kstDate());
    const values: Record<string, AdoptTextInput> = {};
    for (const pick of body.picks) {
      const slot = findSlot(slotDefs, pick.slotId);
      if (!slot) throw new HttpError(400, "invalid_request", "이 페이지에 없는 칸이에요. 화면을 새로 고쳐 주세요.");
      const match = candidatesFromGeneration(generation, slot.slotId).find((c) => isSameCopy(c, pick.text));
      if (match === undefined) {
        throw new HttpError(400, "invalid_request", "AI 가 만든 후보와 달라요. 고친 문구는 '직접 고치기'로 저장해 주세요.");
      }
      const checked = checkSlotText(slot, match);
      if (!checked.ok) throw new HttpError(400, "invalid_request", checked.message);
      if (!checked.text) throw new HttpError(400, "invalid_request", "빈 문구는 고를 수 없어요.");
      values[slot.slotId] = { text: checked.text, source: "ai", generationId: generation.id };
    }

    await setLandingSlots(shop.id, values, { templateId: shop.templateId ?? DEFAULT_TEMPLATE_ID });
    revalidateShopPages(shop);
    return NextResponse.json({ ok: true, saved: Object.keys(values) });
  } catch (err) {
    return handleRouteError(err);
  }
}
