import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACTING_SHOP_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { requireApiUser } from "@/lib/auth/guards";
import { isRecentLogin } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { deleteOwnerAccount } from "@/lib/security/accountDeletion";
import { deleteAccountBodySchema } from "@/lib/security/schemas";

/**
 * DELETE /api/auth/account { confirmText: "탈퇴합니다" } — 회원 탈퇴 (원장님 본인만)
 * 방금 로그인한 세션이면 디자인·사진·가게 정보·로그인 계정을 지운다 (lib/security/accountDeletion.ts).
 * 로그인한 지 오래됐으면 401 → 화면이 "다시 로그인"을 보여 준다 (구글 로그인은 비밀번호가 없음).
 * 매니저 계정은 여기서 지우지 않는다 (운영 담당자가 처리).
 */
export async function DELETE(request: Request) {
  try {
    const user = await requireApiUser();
    if (user.role !== "owner") {
      throw new HttpError(403, "forbidden", "매니저 계정은 운영 담당자에게 삭제를 요청해 주세요.");
    }
    await readJson(request, deleteAccountBodySchema);
    const cookieStore = await cookies();
    if (!(await isRecentLogin(cookieStore.get(SESSION_COOKIE_NAME)?.value))) {
      throw new HttpError(401, "unauthorized", "다시 로그인한 뒤 탈퇴할 수 있어요.");
    }

    await deleteOwnerAccount(user);

    cookieStore.delete(SESSION_COOKIE_NAME);
    cookieStore.delete(ACTING_SHOP_COOKIE_NAME);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
