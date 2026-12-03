import type { Metadata } from "next";
import Link from "next/link";
import { requireDashboardContext } from "@/lib/auth/context";
import { isEmailVerified } from "@/lib/security/emailVerification";
import { formatKoreanDate } from "@/lib/utils/time";
import { ownerTitle } from "@/lib/utils/name";
import { DeleteAccountButton } from "@/components/auth/DeleteAccountButton";
import { EmailVerificationBanner } from "@/components/auth/EmailVerificationBanner";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { ChangePasswordForm } from "./_components/ChangePasswordForm";
import { SignOutAllButton } from "./_components/SignOutAllButton";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = { title: "내 계정" };

/**
 * /dashboard/account — 로그인한 "사람"의 계정 화면 (가게가 아니라 계정).
 * 매니저가 대신 수정 중이어도 이 화면은 매니저 본인의 계정이다.
 * 화면에는 계정 정보 몇 가지만 넘긴다. 비밀번호·토큰은 다루지 않는다.
 */
export default async function AccountPage() {
  const { user, actingAs } = await requireDashboardContext();
  const verified = await isEmailVerified(user.uid);
  const isOwner = user.role === "owner";

  return (
    <div className="space-y-4">
      <PageHeader title="내 계정" description="비밀번호, 로그인한 기기, 내 데이터를 관리해요." />

      {actingAs === "manager" && (
        <Notice tone="info">이 화면은 지금 보고 있는 가게가 아니라 매니저님 본인의 계정이에요.</Notice>
      )}
      <EmailVerificationBanner user={user} />

      <Card title="계정 정보">
        <dl className="grid grid-cols-[88px_1fr] gap-x-3 gap-y-2 text-[15px]">
          <dt className="text-muted">이름</dt>
          <dd className="text-ink">{isOwner ? ownerTitle(user.name) : user.name || "매니저"}</dd>
          <dt className="text-muted">이메일</dt>
          <dd className="flex flex-wrap items-center gap-2 break-all text-ink">
            {user.email || "-"}
            <Badge tone={verified ? "success" : "warning"}>{verified ? "인증 완료" : "인증 전"}</Badge>
          </dd>
          <dt className="text-muted">가입일</dt>
          <dd className="text-ink">{formatKoreanDate(user.createdAt)}</dd>
        </dl>
      </Card>

      <Card title="비밀번호 바꾸기" description="지금 비밀번호를 한 번 더 확인해요. 바꾸면 다른 기기에서는 로그아웃돼요.">
        <ChangePasswordForm />
      </Card>

      <Card title="로그인한 기기" description="휴대폰을 잃어버렸거나 다른 사람 컴퓨터에서 로그인했다면 모든 기기에서 로그아웃하세요.">
        <SignOutAllButton />
      </Card>

      {isOwner && (
        <Card title="내 데이터 다운로드" description="가게 정보, 만든 문구·글, 결제 기록 등 원장님의 데이터를 파일(JSON)로 받아요.">
          {/* 일반 링크로 받는다 (서버가 파일로 내려 줌) */}
          <a href="/api/auth/account/export" download className={buttonClasses({ variant: "secondary" })}>
            내 데이터 다운로드
          </a>
        </Card>
      )}

      {isOwner ? (
        <Card title="회원 탈퇴" description="가게 페이지·문구·사진과 로그인 계정이 지워지고 되돌릴 수 없어요.">
          <DeleteAccountButton />
        </Card>
      ) : (
        <Notice tone="info">매니저 계정 삭제는 운영 담당자에게 요청해 주세요.</Notice>
      )}

      <p className="pb-4 text-center text-sm text-muted">
        <Link href="/terms" className="underline underline-offset-2">
          이용약관
        </Link>
        <span className="mx-2">·</span>
        <Link href="/privacy" className="underline underline-offset-2">
          개인정보처리방침
        </Link>
      </p>
    </div>
  );
}
