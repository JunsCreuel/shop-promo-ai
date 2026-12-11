import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { sha256Hex } from "@/lib/security/hash";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";
import { cleanClient } from "@/lib/clients/clients";
import { regOpen } from "@/lib/clients/app";
import { addMessage, deleteClient } from "@/lib/clients/store";
import { appCaller, registerShop } from "@/lib/app/device";

/**
 * 사장님 앱에서 직접 가게 등록 · 탈퇴 (담당자 연결 코드 없이 시작하는 길).
 * POST { name, industry, area, phone?, menu?, agree: true, label? } = 가게를 만들고 이 기기를 잇고 기기 열쇠를 줌.
 *   개인정보처리방침 시행일(REG_FROM) 전에는 막음. 같은 연결 하루 3곳 · 전체 하루 200곳까지.
 * DELETE = 앱에서 직접 등록한 가게를 지움 (가게 정보 · 대화 · 달력 · 시안 · 주문서 · 이어진 휴대폰). 담당자가 등록한 가게는 연결만 끊으라고 답함.
 */
const DAY = 24 * 60 * 60;
const IDS = new Set(INDUSTRY_TILES.map((t) => t.id));

const bodySchema = z.object({
  name: z.string().trim().min(1).max(40),
  industry: z.string().refine((v) => IDS.has(v as (typeof INDUSTRY_TILES)[number]["id"])),
  area: z.string().trim().min(1).max(40),
  phone: z.string().trim().max(30).optional(),
  menu: z.string().trim().max(600).optional(),
  agree: z.literal(true),
  label: z.string().trim().max(60).optional(),
});

export async function POST(request: Request) {
  try {
    if (!regOpen(new Date()))
      throw new HttpError(
        403,
        "forbidden",
        "가게 등록은 12월 16일부터 열려요. 지금은 담당자에게 받은 연결 코드로 시작해 주세요.",
      );
    const v = await readJson(request, bodySchema);
    const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    if (
      !(await rateLimit(`appReg:${sha256Hex(ip)}`, 3, DAY)).ok ||
      !(await rateLimit("appReg:all", 200, DAY)).ok
    )
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘은 더 등록할 수 없어요. 내일 다시 시도해 주세요.",
      );
    const input = cleanClient({
      name: v.name,
      industry: v.industry,
      area: v.area,
      phone: v.phone ?? "",
      menu: v.menu ?? "",
    });
    const { token, client } = await registerShop(input, v.label ?? "");
    await addMessage(
      client.id,
      "promo",
      `${client.name} 사장님, 반가워요. 저는 이 가게의 홍보를 챙기는 PROMO 매니저예요. 홍보할 때가 되면 먼저 알려 드릴게요. 만들고 싶은 홍보물이 있으면 "홍보물 만들어 보기"를 눌러 주세요.`,
      false,
      { offer: "brief" },
    );
    return NextResponse.json({ ok: true, token, shop: client.name });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    // 휴대폰 앱(기기 열쇠)에서만 — 웹 관리자 미리 보기로는 지우지 않는다
    if (!/^Bearer\s/i.test(request.headers.get("authorization") ?? ""))
      throw new HttpError(403, "forbidden", "앱에서만 할 수 있어요.");
    const { client } = await appCaller(request);
    if (client.source !== "app")
      throw new HttpError(
        409,
        "conflict",
        "담당자가 관리하는 가게예요. 탈퇴는 담당자에게 말씀해 주세요.",
      );
    await deleteClient(client.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
