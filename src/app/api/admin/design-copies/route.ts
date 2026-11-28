import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { applyCopyLinks, scanCopyLinks } from "@/lib/designs/copyLinksStore";

/**
 * 예전 수정 사본 정리 (관리자만, P-016 구조 5-2). lib/designs/copyLinks.ts
 * - GET  = 미리 보기(dry-run): 몇 건이 어떻게 바뀌는지 숫자만 (바꾸지 않음)
 * - POST { confirm: "link" } = 실제로 사본에 parent·slot 을 써 넣음. 운영 데이터를 고치므로 대표 확인 뒤에만 부른다
 */
const summary = (p: Awaited<ReturnType<typeof scanCopyLinks>>) => ({
  fullDesigns: p.fullDesigns,
  fullWithEdits: p.fullWithEdits,
  toLink: p.links.length,
  alreadyLinked: p.alreadyLinked,
  missingCopies: p.missingCopies,
  otherOwner: p.otherOwner,
  unknownParent: p.unknownParent,
});

export async function GET() {
  try {
    await requireApiUser("manager");
    const plan = await scanCopyLinks();
    return NextResponse.json({ ok: true, dryRun: true, ...summary(plan) });
  } catch (err) {
    return handleRouteError(err);
  }
}

const bodySchema = z.object({ confirm: z.literal("link") });

export async function POST(request: Request) {
  try {
    await requireApiUser("manager");
    await readJson(request, bodySchema);
    const plan = await scanCopyLinks();
    const linked = await applyCopyLinks(plan);
    return NextResponse.json({ ok: true, dryRun: false, linked, ...summary(plan) });
  } catch (err) {
    return handleRouteError(err);
  }
}
