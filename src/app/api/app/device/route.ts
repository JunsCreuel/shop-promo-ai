import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { INVITE_CODE } from "@/lib/clients/app";
import { addMessage } from "@/lib/clients/store";
import { linkDevice, setPushToken, unlinkDevice } from "@/lib/app/device";
import { PUSH_TOKEN, pushOpen } from "@/lib/app/pushText";

/**
 * 스토어 앱 연결.
 * POST { code, label? } = 담당자가 준 연결 코드로 이 기기를 가게에 잇고 기기 열쇠를 줌 (코드는 한 번만, 틀린 코드는 연결마다 하루 20번까지)
 * PUT { push } = 이 기기의 알림 주소(Expo 푸시 토큰)를 적음
 * DELETE = 이 기기 연결 끊기 (Authorization 의 열쇠를 지움)
 */
const DAY = 24 * 60 * 60;

export async function POST(request: Request) {
  try {
    const { code, label } = await readJson(
      request,
      z.object({ code: z.string().trim(), label: z.string().trim().max(60).optional() }),
    );
    const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    const lim = await rateLimit(`appLink:${ip}`, 20, DAY);
    if (!lim.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘은 더 시도할 수 없어요. 담당자에게 문의해 주세요.",
      );
    if (!INVITE_CODE.test(code))
      throw new HttpError(404, "not_found", "연결 코드를 다시 확인해 주세요.");
    const { token, client } = await linkDevice(code, label ?? "");
    await addMessage(
      client.id,
      "promo",
      `${client.name} 사장님, 반가워요. 홍보물 부탁 · 시안 확인 · 가게 정보 변경을 이 대화에서 편하게 말씀해 주세요.`,
    );
    return NextResponse.json({ ok: true, token, shop: client.name });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const { push } = await readJson(
      request,
      z.object({ push: z.string().trim().regex(PUSH_TOKEN) }),
    );
    // 개인정보처리방침 시행일 전에는 알림 주소를 받지 않는다
    if (!pushOpen(new Date())) return NextResponse.json({ ok: true, saved: false });
    if (!(await setPushToken(request, push)))
      throw new HttpError(401, "unauthorized", "연결이 끊겼어요. 연결 코드를 다시 넣어 주세요.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    await unlinkDevice(request);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
