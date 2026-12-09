import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";
import { CLIENT_MAX, cleanClient } from "@/lib/clients/clients";
import { webRegOpen } from "@/lib/clients/app";
import { listAssets } from "@/lib/clients/assets";
import { shopSteps } from "@/lib/clients/shopSteps";
import { clientOfOwner, patchWebShop, registerWebShop } from "@/lib/clients/store";

/**
 * 내 가게 (사이트 가게 등록 — 가게 정보 · 사진 먼저, 그 뒤 관리 서비스 안내 · 상담).
 * GET = 내 가게 + 완성도 · POST { name, industry, area, agree } = 등록 · PATCH { menu?, phone?, colors? } = 칸 채우기.
 * 개인정보처리방침 공고 전(WEB_REG_FROM 빈 값)에는 관리자만.
 */
const DAY = 24 * 60 * 60;
const IDS = new Set<string>(INDUSTRY_TILES.map((t) => t.id));

async function caller() {
  const user = await requireApiUser();
  if (!webRegOpen(new Date(), user.role)) throw new HttpError(403, "forbidden", "가게 등록은 아직 열리지 않았어요.");
  return user;
}

export async function GET() {
  try {
    const user = await caller();
    const shop = await clientOfOwner(user.uid);
    if (!shop) return NextResponse.json({ ok: true, shop: null });
    const assets = await listAssets(shop.id);
    return NextResponse.json({ ok: true, shop: { id: shop.id, name: shop.name, industry: shop.industry, area: shop.area, menu: shop.menu, phone: shop.phone, colors: shop.colors }, assets, steps: shopSteps(shop, assets) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await caller();
    const v = await readJson(request, z.object({ name: z.string().trim().min(1).max(CLIENT_MAX.name), industry: z.string().refine((x) => IDS.has(x)), area: z.string().trim().min(1).max(CLIENT_MAX.area), agree: z.literal(true) }));
    if (user.role !== "manager" && (!(await rateLimit(`webReg:${user.uid}`, 3, DAY)).ok || !(await rateLimit("webReg:all", 200, DAY)).ok)) throw new HttpError(429, "quota_exceeded", "오늘은 더 등록할 수 없어요. 내일 다시 시도해 주세요.");
    const shop = await registerWebShop(user.uid, cleanClient({ name: v.name, industry: v.industry, area: v.area }));
    return NextResponse.json({ ok: true, id: shop.id });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await caller();
    const shop = await clientOfOwner(user.uid);
    if (!shop) throw new HttpError(404, "not_found", "등록한 가게가 없어요.");
    const v = await readJson(request, z.object({ menu: z.string().max(CLIENT_MAX.menu).optional(), phone: z.string().max(CLIENT_MAX.phone).optional(), colors: z.string().max(CLIENT_MAX.colors).optional() }));
    const clean = Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === "string").map(([k, x]) => [k, (x as string).trim()]));
    await patchWebShop(shop.id, clean);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
