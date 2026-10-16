import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError } from "@/lib/http";
import { buildAccountExport } from "@/lib/security/accountExport";
import { assertRateLimit } from "@/lib/security/rateLimit";
import { kstDate } from "@/lib/utils/time";

/**
 * GET /api/auth/account/export — 내 데이터 내려받기 (JSON 파일)
 * 로그인한 본인의 데이터만 담는다. 어떤 값도 요청에서 받지 않는다 (uid 는 세션에서).
 */
export async function GET() {
  try {
    const user = await requireApiUser();
    await assertRateLimit("exportPerUser", user.uid);
    const data = await buildAccountExport(user);
    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="my-data-${kstDate()}.json"`,
        "Cache-Control": "no-store, private",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
