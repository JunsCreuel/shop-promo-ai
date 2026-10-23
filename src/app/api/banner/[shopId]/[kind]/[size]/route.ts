import { assertCanAccessShop, requireApiUser } from "@/lib/auth";
import { BannerTargetMissingError, buildBannerModel } from "@/lib/banner/model";
import { loadPhotoDataUri } from "@/lib/banner/photo";
import { renderBannerPng } from "@/lib/banner/render";
import { MENU_BOARD_TARGET_ID, bannerFileName, isBannerSize, isBannerType } from "@/lib/banner/spec";
import { getBannerEntry, getSubscription } from "@/lib/db";
import { HttpError, handleRouteError } from "@/lib/http";
import { isSubscriptionUsable } from "@/lib/types";
import { kstDate } from "@/lib/utils/time";

/**
 * GET /api/banner/[shopId]/[kind]/[size]?target=&download=1 — 배너 PNG (next/og ImageResponse, Node 런타임)
 *
 * - kind: event | menuBoard | notice, size: square | portrait | story (src/lib/banner/spec.ts). 아니면 404.
 * - target: event 면 이벤트 id, notice 면 공지 id (menuBoard 는 없음)
 * - 저장된 파일이 아니라 요청마다 가게 문서로 그린다 → 가격·조건을 바꾸면 다음 요청부터 바로 바뀐다.
 * - 권한: 로그인 + 이 가게의 주인 또는 매니저(assertCanAccessShop). 원장님은 구독이 살아 있어야 한다.
 * - 응답은 그 사람만 보는 것(Cache-Control: private, no-store).
 * (런타임은 기본값 nodejs — 글꼴 파일을 읽어야 해서 edge 는 안 됨)
 */

/** 가게·이벤트·공지 id 모양 (Firestore 경로를 깨뜨리는 글자 막기) */
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

function notFound(message = "배너를 찾을 수 없어요."): HttpError {
  return new HttpError(404, "not_found", message);
}

/** 내려받기 파일 이름 머리글 (한글 이름은 RFC 5987 방식으로, 옛 브라우저용 영문 이름도 같이) */
function contentDisposition(fileName: string, fallback: string): string {
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function GET(request: Request, ctx: RouteContext<"/api/banner/[shopId]/[kind]/[size]">) {
  try {
    const user = await requireApiUser();
    const { shopId, kind, size } = await ctx.params;
    if (!ID_PATTERN.test(shopId) || !isBannerType(kind) || !isBannerSize(size)) throw notFound();

    const url = new URL(request.url);
    const target = url.searchParams.get("target") ?? "";
    if (kind !== "menuBoard" && !ID_PATTERN.test(target)) throw notFound();

    // 테넌트 확인: 원장님은 자기 가게만, 매니저는 어느 가게든 (보기)
    const shop = await assertCanAccessShop(user, shopId);
    if (user.role !== "manager" && !isSubscriptionUsable(await getSubscription(shop.id))) {
      throw new HttpError(403, "plan_not_allowed", "요금제 결제 후 배너를 만들고 다운로드할 수 있어요.");
    }

    const targetId = kind === "menuBoard" ? MENU_BOARD_TARGET_ID : target;
    const entry = await getBannerEntry(shop.id, kind, targetId);
    let model;
    try {
      model = buildBannerModel({
        shop,
        bannerType: kind,
        size,
        entry,
        eventId: kind === "event" ? target : undefined,
        notice: kind === "notice" ? (entry?.notice ?? null) : undefined,
        today: kstDate(),
      });
    } catch (err) {
      if (err instanceof BannerTargetMissingError) throw notFound(err.message);
      throw err;
    }

    const photoSrc = model.photo ? await loadPhotoDataUri(model.photo.storagePath) : null;
    const png = await renderBannerPng(model, photoSrc);

    const headers: Record<string, string> = {
      "Content-Type": "image/png",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    };
    if (url.searchParams.get("download") === "1") {
      headers["Content-Disposition"] = contentDisposition(bannerFileName(shop.name, kind, size), `banner-${kind}-${size}.png`);
    }
    return new Response(png, { status: 200, headers });
  } catch (err) {
    return handleRouteError(err);
  }
}
