import "server-only";
import { cache } from "react";
import { auth } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";

/**
 * 이메일 인증 확인 (서버 전용).
 *
 * 세션 쿠키 안의 email_verified 는 로그인할 때 값이라서, 로그인 뒤 메일 링크를 눌러도 바뀌지 않는다.
 * 그래서 Firebase Auth 의 계정 정보를 직접 읽는다 (요청 한 번에 한 번만 — React cache).
 *
 * 결제(F)와 가게 페이지 공개(C)는 인증된 이메일이 필요하다:
 *   await assertEmailVerified(user);
 * 매니저 계정은 매니저로 지정될 때 이미 인증을 마쳤다(roleForEmail).
 */
export const isEmailVerified = cache(async (uid: string): Promise<boolean> => {
  try {
    const record = await auth.getUser(uid);
    return record.emailVerified === true;
  } catch {
    return false;
  }
});

/** 이메일 인증 전이면 HttpError(403) */
export async function assertEmailVerified(user: Pick<SessionUser, "uid">): Promise<void> {
  if (!(await isEmailVerified(user.uid))) {
    throw new HttpError(403, "forbidden", "이메일 인증을 먼저 마쳐 주세요. 받은 메일함의 인증 링크를 눌러 주세요.");
  }
}
