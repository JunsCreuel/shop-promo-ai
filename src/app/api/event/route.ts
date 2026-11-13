import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { buildFacts, validateEventForm } from "@/lib/event/schema";
import { EVENT_ID_RE, saveStoreAndEvent, saveTreatmentCatalog } from "@/lib/event/store";
import { handleRouteError, readJson } from "@/lib/http";
import { todayIn } from "@/lib/locale/format";
import { DEFAULT_COUNTRY } from "@/lib/locale/locales";

/**
 * POST /api/event — 행사 홍보 세트 1단계: 가게 정보 + 행사 입력을 검사하고 저장 (AI·크레딧 없음).
 * body: { store, event, eventId? }  (eventId 가 있으면 그 행사를 고친다)
 * 응답: { ok: true, storeId, eventId, facts } / 칸 오류는 400 { ok: false, code, message, fieldErrors }
 * 화면과 같은 검사(lib/event/schema.ts)를 서버에서 한 번 더 한다.
 */
const bodySchema = z.object({
  store: z.unknown(),
  event: z.unknown(),
  eventId: z.string().regex(EVENT_ID_RE).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    const v = validateEventForm({ store: body.store, event: body.event }, todayIn(DEFAULT_COUNTRY));
    if (!v.ok) {
      return NextResponse.json(
        { ok: false, code: "invalid_request", message: Object.values(v.errors)[0] ?? "입력값을 다시 확인해 주세요.", fieldErrors: v.errors },
        { status: 400 },
      );
    }
    const facts = buildFacts(v.store, v.event);
    const saved = await saveStoreAndEvent(user.uid, v.store, v.event, facts, body.eventId);
    // 시술 정보는 다음 행사에서 불러오게 따로 저장 (실패해도 행사 저장은 그대로)
    await saveTreatmentCatalog(saved.storeId, v.event.treatments).catch((e) => console.warn("[event] 시술 정보 저장 실패", e instanceof Error ? e.message : ""));
    return NextResponse.json({ ok: true, ...saved, facts });
  } catch (err) {
    return handleRouteError(err);
  }
}
