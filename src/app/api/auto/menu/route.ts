import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import {
  chargeCredits,
  creditsForResponse,
  refundCredits,
  type Charge,
} from "@/lib/credits/credits";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { errorNote } from "@/lib/errorRef";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { menuRender } from "@/lib/auto/fullRender";
import { MENU_MAX, FOOTER_MAX, SIGNATURE_MAX, menuStyles } from "@/lib/auto/menuBoard";
import { MENU_OPEN } from "@/components/auto-banner/productRules";

/**
 * POST /api/auto/menu — 메뉴판 한 번 = 2장 (2026-11-21 사용자 "메뉴판 주문서 상품 칸은 열되 아직 닫아 놔").
 * 음식점 = 차림표 2장 · 카페 = 목록형 1장 + 격자형 1장 (대표 메뉴를 고르지 않으면 목록형 2장). A4 세로(2:3).
 * 크레딧 350 (menu) 한 번. 글자 검사를 통과한 장만 돌려주고, 한 장도 통과하지 못하면 크레딧을 돌려준다 (손님 흐름 규칙: 검사 통과한 그림만).
 * 닫혀 있는 동안(MENU_OPEN false)은 관리자만. 악용 막기: 같은 IP 하루 20번, 전체 하루 500번. 저장하지 않는다.
 */
const s = (n: number) => z.string().trim().max(n).default("");
const bodySchema = z.object({
  kind: z.enum(["food", "cafe"]),
  shop: z.string().trim().min(1).max(30),
  title: s(20),
  items: z
    .array(
      z.object({
        cat: s(24),
        name: z.string().trim().min(1).max(24),
        desc: s(30),
        price: z.string().trim().min(1).max(14),
      }),
    )
    .min(1)
    .max(MENU_MAX),
  signatures: z.array(z.string().trim().max(24)).max(SIGNATURE_MAX).default([]),
  footer: z
    .array(z.object({ label: s(12), value: s(40) }))
    .max(FOOTER_MAX)
    .default([]),
});

const PER_IP_PER_DAY = 20;
const GLOBAL_PER_DAY = 500;
const DAY = 24 * 60 * 60;

export const maxDuration = 240;

export async function POST(request: Request) {
  let charge: Charge | null = null;
  const user = await requireApiUser().catch((e) => e as Error);
  try {
    if (user instanceof Error) throw user;
    if (!MENU_OPEN && user.role !== "manager")
      throw new HttpError(403, "forbidden", "메뉴판은 준비 중이에요.");
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured())
      return jsonError(503, "not_implemented", "사진 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`menu:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("menu:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 만들 수 있는 메뉴판 횟수를 다 썼어요. 내일 다시 해 주세요.",
      );

    charge = await chargeCredits(user, "menu");
    const styles = menuStyles(body.kind, body.signatures.some(Boolean));
    const base = {
      kind: body.kind,
      shop: body.shop,
      title: body.title,
      items: body.items,
      signatures: body.signatures.filter(Boolean),
      footer: body.footer,
      aspect: "2:3" as const,
    };
    const outs = await Promise.all(
      styles.map((style) =>
        menuRender({ ...base, style, signature: body.signatures.find(Boolean) }).catch(() => null),
      ),
    );
    const images = outs.flatMap((o, i) =>
      o && o.checked && o.textOk ? [{ image: o.image, style: styles[i] }] : [],
    );
    if (!images.length) {
      await refundCredits(user, charge);
      charge = null;
      throw new HttpError(
        422,
        "invalid_request",
        "메뉴 글자가 정확하게 그려지지 않았어요. 쓴 횟수는 돌려드렸어요. 다시 해 주세요.",
      );
    }
    return NextResponse.json({ ok: true, images, ...creditsForResponse(charge) });
  } catch (err) {
    if (charge && !(user instanceof Error)) await refundCredits(user, charge);
    if (err instanceof HttpError) return handleRouteError(err);
    const code = String((err as { status?: unknown }).status ?? "api");
    return handleRouteError(
      new HttpError(
        502,
        "internal_error",
        `메뉴판을 만들지 못했어요.${charge ? " 쓴 횟수는 돌려드렸어요." : ""}${errorNote("auto/menu", code)}`,
      ),
    );
  }
}
