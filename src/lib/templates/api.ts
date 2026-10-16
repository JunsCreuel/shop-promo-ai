import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { assertCanEditShop, requireApiUser } from "@/lib/auth";
import { readJson, type ApiErrorBody, type ApiErrorCode } from "@/lib/http";
import type { SessionUser, Shop } from "@/lib/types";

/**
 * /api/landing/* 공통 시작 부분 (docs/ARCHITECTURE.md 5장 "화면 ↔ API 약속").
 * 1. requireApiUser()       — 로그인 확인 (401)
 * 2. readJson(schema)       — 같은 사이트 + JSON + zod 검사 (403/415/400)
 * 3. assertCanEditShop()    — 가게 주인, 또는 프리미엄 가게의 매니저만 (403/404)
 * 화면이 보낸 shopId 는 3번을 통과해야만 쓴다.
 */
export async function readEditRequest<S extends z.ZodType<{ shopId: string }>>(
  request: Request,
  schema: S,
): Promise<{ user: SessionUser; shop: Shop; body: z.infer<S> }> {
  const user = await requireApiUser();
  const body = await readJson(request, schema);
  const shop = await assertCanEditShop(user, body.shopId);
  return { user, shop, body };
}

/** { ok: false, code, message } 에 화면이 쓸 값을 더 붙인 실패 응답 */
export function jsonErrorWith(status: number, code: ApiErrorCode, message: string, extra: Record<string, unknown>) {
  const body: ApiErrorBody & Record<string, unknown> = { ...extra, ok: false, code, message };
  return NextResponse.json(body, { status });
}
