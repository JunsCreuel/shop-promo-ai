import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/http";
import { getPlan, listMessages, listProofs } from "@/lib/clients/store";
import { monthKey } from "@/lib/clients/plan";
import { appCaller } from "@/lib/app/device";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";

/** GET /api/app/home — 스토어 앱 첫 화면에 필요한 것 한 번에: 가게 정보 줄 · 대화 · 이번 달 홍보 달력 · 받은 시안 */
export async function GET(request: Request) {
  try {
    const { client } = await appCaller(request);
    const [messages, plan, proofs] = await Promise.all([listMessages(client.id), getPlan(client.id, monthKey(new Date())).catch(() => null), listProofs(client.id).catch(() => [])]);
    const industry = INDUSTRY_TILES.filter((t) => t.id === client.industry).map((t) => t.label).join(" / ");
    const lines = (
      [
        ["가게 이름", client.name],
        ["업종", industry],
        ["지역", client.area],
        ["전화", client.phone],
        ["주소", client.address],
        ["메뉴 · 가격", client.menu],
      ] as Array<[string, string]>
    ).filter(([, v]) => v);
    return NextResponse.json({ ok: true, shop: { name: client.name, lines }, messages, plan, proofs }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return handleRouteError(err);
  }
}
