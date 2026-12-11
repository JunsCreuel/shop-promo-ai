import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { copySummary } from "@/lib/designs/copyLinks";
import { applyCopyLinks, recordCopyLinkRun, scanCopyLinks } from "@/lib/designs/copyLinksStore";

/**
 * 예전 수정 사본 정리 (관리자만, P-016 구조 5-2). lib/designs/copyLinks.ts · 화면 = /admin/design-copies (대표가 직접 누름)
 * - GET  = 미리 보기(dry-run): 몇 건이 어떻게 바뀌는지 숫자만 (바꾸지 않음)
 * - POST { confirm: "link" } = 실제로 사본에 parent·slot 을 써 넣고, 누가 · 언제 · 몇 건을 designCopyLogs 에 남긴다
 */
export async function GET() {
  try {
    await requireApiUser("manager");
    return NextResponse.json({ ok: true, dryRun: true, ...copySummary(await scanCopyLinks()) });
  } catch (err) {
    return handleRouteError(err);
  }
}

const bodySchema = z.object({ confirm: z.literal("link") });

export async function POST(request: Request) {
  try {
    const me = await requireApiUser("manager");
    await readJson(request, bodySchema);
    const plan = await scanCopyLinks();
    const linked = await applyCopyLinks(plan);
    await recordCopyLinkRun({
      by: me.email || me.uid,
      at: new Date().toISOString(),
      linked,
      toLink: plan.links.length,
    });
    // 다시 세어 지금 상태 (이어 붙인 만큼 toLink 가 0 으로)
    return NextResponse.json({
      ok: true,
      dryRun: false,
      linked,
      ...copySummary(await scanCopyLinks()),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
