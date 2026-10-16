import { NextResponse } from "next/server";
import { removeLandingSlot, setLandingSlots } from "@/lib/db";
import { handleRouteError, HttpError } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { readEditRequest } from "@/lib/templates/api";
import { checkSlotText, findSlot } from "@/lib/templates/editing";
import { slotEditRequestSchema } from "@/lib/templates/requests";
import { DEFAULT_TEMPLATE_ID } from "@/lib/templates/slots";
import { landingSlotsForShop } from "@/lib/templates/view";
import { kstDate } from "@/lib/utils/time";

/**
 * POST /api/landing/slot — 원장님이 칸 하나를 직접 고치기 (또는 비우기)
 * 요청: { shopId, slotId, text }  — text 가 비어 있으면 그 칸을 비운다
 * 응답: { ok: true, slotId, text }
 *
 * 직접 고친 칸은 source "owner" 로 저장된다 (= editedFields). AI 로 전체를 다시 만들어도 덮어쓰지 않는다.
 * 제어 문자는 지우고, 칸의 글자 수를 넘으면 400.
 */
export async function POST(request: Request) {
  try {
    const { shop, body } = await readEditRequest(request, slotEditRequestSchema);
    const slot = findSlot(landingSlotsForShop(shop, kstDate()), body.slotId);
    if (!slot) throw new HttpError(400, "invalid_request", "이 페이지에 없는 칸이에요. 화면을 새로 고쳐 주세요.");

    const checked = checkSlotText(slot, body.text);
    if (!checked.ok) throw new HttpError(400, "invalid_request", checked.message);

    if (checked.text) {
      await setLandingSlots(
        shop.id,
        { [slot.slotId]: { text: checked.text, source: "owner", generationId: null } },
        { templateId: shop.templateId ?? DEFAULT_TEMPLATE_ID },
      );
    } else {
      await removeLandingSlot(shop.id, slot.slotId);
    }
    revalidateShopPages(shop);
    return NextResponse.json({ ok: true, slotId: slot.slotId, text: checked.text });
  } catch (err) {
    return handleRouteError(err);
  }
}
