import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getShopByOwnerUid } from "@/lib/db/shops";
import { homePathFor, safeNextPath } from "@/lib/auth/roles";
import { getSessionUser } from "@/lib/auth/session";
import { LoginForm } from "@/components/auth/LoginForm";
import { Notice } from "@/components/ui/Notice";

export const metadata: Metadata = { title: "로그인" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const justDeleted = params.deleted === "1";

  // 이미 로그인했으면 바로 들어간다.
  const user = await getSessionUser();
  if (user) {
    const hasShop = user.role === "owner" ? Boolean(await getShopByOwnerUid(user.uid)) : false;
    redirect(next ?? homePathFor(user.role, hasShop));
  }

  return (
    <>
      <h1 className="text-[22px] font-bold text-ink">로그인</h1>
      <p className="mt-1.5 mb-6 text-[15px] text-muted">원장님, 다시 오신 걸 환영해요.</p>
      {justDeleted && (
        <Notice tone="success" className="mb-4">
          탈퇴가 끝났어요. 그동안 이용해 주셔서 감사합니다.
        </Notice>
      )}
      <LoginForm next={next} />
    </>
  );
}
