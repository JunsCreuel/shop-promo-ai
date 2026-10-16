import { NextResponse } from "next/server";
import { getGeneration, getSubscription, setLandingP9, updateShop } from "@/lib/db";
import { getAppUrl } from "@/lib/env";
import { handleRouteError } from "@/lib/http";
import { revalidateShopPages } from "@/lib/revalidate";
import { isSubscriptionUsable } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { jsonErrorWith, readEditRequest } from "@/lib/templates/api";
import { evaluateP9Gate } from "@/lib/templates/p9Gate";
import { publishReadiness } from "@/lib/templates/readiness";
import { publishRequestSchema } from "@/lib/templates/requests";
import { loadLandingState } from "@/lib/templates/server";

/**
 * POST /api/landing/publish — 가게 페이지 공개하기
 * 요청: { shopId, checkGenerationId, confirmIssueKeys? }
 *   - checkGenerationId: 방금 POST /api/ai/check (surface "landing") 가 돌려준 generationId
 *   - confirmIssueKeys: 원장님이 "사실이에요"로 확인한 block 이슈의 키 (p9IssueKey(path, quote))
 * 응답: { ok: true, publishedAt, url, p9Status }
 * 실패: 409 { ok: false, code: "conflict", message, reason, blockers?, unresolved? }
 *
 * 서버가 다시 확인하는 것 (화면에서 버튼을 숨기는 것만으로는 부족):
 * 1. 공개 준비 (구독 사용 가능, 가게 이름, 가게 주소, "(확인 필요)"가 남은 칸)
 * 2. 저장된 P9 검사 기록이 지금 공개될 문구를 검사한 것인지, block 이슈가 확인되었는지
 */
export async function POST(request: Request) {
  try {
    const { user, shop, body } = await readEditRequest(request, publishRequestSchema);

    const [subscription, state] = await Promise.all([getSubscription(shop.id), loadLandingState(shop)]);
    const readiness = publishReadiness({
      shop,
      subscriptionUsable: isSubscriptionUsable(subscription),
      publicCopy: state.publicCopy,
      view: state.view,
    });
    if (readiness.blockers.length > 0) {
      return jsonErrorWith(409, "conflict", readiness.blockers[0].message, { reason: "not_ready", blockers: readiness.blockers });
    }

    const generation = await getGeneration(shop.id, body.checkGenerationId);
    const gate = evaluateP9Gate({
      generation,
      items: state.publicCopy.items,
      plan: shop.plan,
      actorRole: user.role,
      previouslyConfirmed: state.landing?.p9.confirmedIssueKeys ?? [],
      newlyConfirmed: body.confirmIssueKeys ?? [],
      now: new Date(),
    });
    if (!gate.ok) {
      return jsonErrorWith(409, "conflict", gate.message, { reason: gate.reason, unresolved: gate.unresolved });
    }

    // 검사 결과와 "사실이에요" 확인을 기록하고 공개
    await setLandingP9(shop.id, {
      status: gate.status,
      checkedAt: gate.checkedAt,
      generationId: gate.generationId,
      confirmedIssueKeys: gate.confirmedIssueKeys,
    });
    const publishedAt = nowIso();
    const updated = await updateShop(shop.id, { status: "published", publishedAt });
    revalidateShopPages(updated);

    return NextResponse.json({
      ok: true,
      publishedAt,
      url: updated.slug ? `${getAppUrl()}/s/${updated.slug}` : null,
      p9Status: gate.status,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
