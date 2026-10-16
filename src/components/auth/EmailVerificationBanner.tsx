import "server-only";
import { isEmailVerified } from "@/lib/security/emailVerification";
import type { SessionUser } from "@/lib/types";
import { Notice } from "@/components/ui/Notice";
import { ResendVerificationButton } from "./ResendVerificationButton";

/**
 * 이메일 인증 전이면 보이는 안내 띠 (서버 컴포넌트).
 * 사용: <EmailVerificationBanner user={ctx.user} />  — 대시보드 틀(DashboardShell 위)에 넣어 주세요.
 * 매니저 계정에는 보이지 않는다 (매니저는 인증을 마친 주소만 지정됨).
 */
export async function EmailVerificationBanner({ user, className }: { user: Pick<SessionUser, "uid" | "role" | "email">; className?: string }) {
  if (user.role !== "owner") return null;
  if (await isEmailVerified(user.uid)) return null;
  return (
    <Notice tone="warning" title="이메일 인증을 마쳐 주세요" className={className}>
      <p>
        {user.email ? <b>{user.email}</b> : "가입한 주소"} 로 보낸 메일의 링크를 눌러 주세요. 인증을 마쳐야 결제와 가게 페이지 공개를 할 수 있어요.
        인증한 뒤에는 이 화면을 새로 고쳐 주세요.
      </p>
      <div className="mt-2">
        <ResendVerificationButton />
      </div>
    </Notice>
  );
}
