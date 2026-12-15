import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { homePathFor, safeNextPath } from "@/lib/auth/roles";
import { getSessionUser } from "@/lib/auth/session";
import { GoogleLogin } from "@/components/auth/GoogleLogin";
import { Notice } from "@/components/ui/Notice";
import { FunnelPing } from "@/components/funnel/FunnelPing";
import { MAKER_OPEN } from "@/lib/site/areas";

export const metadata: Metadata = { title: "로그인" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const justDeleted = params.deleted === "1";

  // 이미 로그인했으면 바로 들어간다.
  const user = await getSessionUser();
  if (user) {
    redirect(next ?? homePathFor(user.role));
  }

  return (
    <>
      {/* 2026-11-17 사용자 지시: 가입 화면 큰 문구 (무료 체험 = 홍보물 1건, lib/credits/plans.ts free). 11-19 체험이 포스터·SNS 2장 / 전단지·배너 시안 4장으로 갈려 장수 대신 "하나"로. 11-18 "배너 만들기" → "홍보물 만들기"에 맞춰 "배너" → "홍보물". 2026-11-27 P-014: "바로" 뺌 — 하루 정원이 차면 그날은 체험이 안 나옴 (팀장 결정) */}
      {/* 손님이 스스로 만드는 길을 닫아 둔 동안은 가입을 권하지 않고 "로그인"만 */}
      <h1 className="mb-8 text-center text-lg font-bold leading-snug text-ink">
        {MAKER_OPEN ? (
          <>
            무료로 가입하고
            <br />
            홍보물 하나를 만들어 보세요
          </>
        ) : (
          "로그인"
        )}
      </h1>
      {justDeleted && (
        <Notice tone="success" className="mb-4">
          탈퇴가 끝났어요. 그동안 이용해 주셔서 감사합니다.
        </Notice>
      )}
      <GoogleLogin next={next} />
      <FunnelPing step="login" />
    </>
  );
}
