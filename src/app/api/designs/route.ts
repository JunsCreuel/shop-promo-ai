import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { createDesign, designBodySchema, listDesigns } from "@/lib/designs/designs";
import { pickedClient } from "@/lib/clients/picked";
import { logWork } from "@/lib/clients/store";

/**
 * GET  /api/designs — 내 디자인 목록 (최근 고친 순, 작은 그림 포함)
 * POST /api/designs — 디자인 저장 (사진은 서버가 Storage 에 올리고 주소로 바꿔 돌려준다)
 * 로그인한 본인 것만.
 */

/** PROMO 스튜디오가 홍보 건에서 만들기 화면을 열 때 적어 두는 번호 (desktop/main.cjs) */
const WORK_COOKIE = "promo_work";
const WORK_ID = /^[0-9a-f-]{36}$/;

export async function GET() {
  try {
    const user = await requireApiUser();
    return NextResponse.json({ ok: true, designs: await listDesigns(user) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, designBodySchema);
    // 관리자가 가게를 골라 두었으면 그 가게의 홍보물로 묶는다
    const client = user.role === "manager" ? await pickedClient() : null;
    const work = user.role === "manager" ? (await cookies()).get(WORK_COOKIE)?.value : undefined;
    const made = await createDesign(user, body, client?.id, work && WORK_ID.test(work) ? work : undefined);
    // 관리 가게 일한 시간: 담당자는 주문만 넣고, 시안은 PROMO 가 그림
    if (client) {
      await logWork(client.id, "order");
      await logWork(client.id, "draw");
    }
    return NextResponse.json({ ok: true, ...made });
  } catch (err) {
    return handleRouteError(err);
  }
}
