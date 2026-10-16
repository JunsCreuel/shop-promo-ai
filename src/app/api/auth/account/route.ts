import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACTING_SHOP_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { requireApiUser } from "@/lib/auth/guards";
import { auth } from "@/lib/firebase/admin";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { deleteOwnerAccount } from "@/lib/security/accountDeletion";
import { verifyPassword } from "@/lib/security/identityToolkit";
import { assertRateLimit } from "@/lib/security/rateLimit";
import { deleteAccountBodySchema } from "@/lib/security/schemas";

/**
 * DELETE /api/auth/account { password, confirmText: "탈퇴합니다" } — 회원 탈퇴 (원장님 본인만)
 * 현재 비밀번호로 다시 확인한 뒤, 가게 데이터·사진·로그인 계정을 지운다 (lib/security/accountDeletion.ts).
 * 매니저 계정은 여기서 지우지 않는다 (운영 담당자가 처리).
 */
export async function DELETE(request: Request) {
  try {
    const user = await requireApiUser();
    if (user.role !== "owner") {
      throw new HttpError(403, "forbidden", "매니저 계정은 운영 담당자에게 삭제를 요청해 주세요.");
    }
    const body = await readJson(request, deleteAccountBodySchema);
    await assertRateLimit("reauthPerUser", user.uid);

    const email = (await auth.getUser(user.uid)).email;
    const check = email ? await verifyPassword(email, body.password) : null;
    if (!check || check.uid !== user.uid) throw new HttpError(400, "invalid_request", "비밀번호가 맞지 않아요.");

    await deleteOwnerAccount(user);

    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE_NAME);
    cookieStore.delete(ACTING_SHOP_COOKIE_NAME);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
