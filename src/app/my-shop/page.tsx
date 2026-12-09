import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudioShell } from "@/components/layout/StudioShell";
import { MyShop } from "@/components/shop/MyShop";
import { getSessionUser } from "@/lib/auth/session";
import { webRegOpen } from "@/lib/clients/app";

export const metadata: Metadata = { title: "가게 등록" };
export const dynamic = "force-dynamic";

/**
 * 내 가게 (/my-shop): 사이트 가게 등록 → 다가오는 홍보 + 가게 완성도 → 관리 서비스 · 상담 신청.
 * 개인정보처리방침에 항목을 더해 공고하기 전(WEB_REG_FROM 빈 값)에는 관리자만 — 손님은 관리 서비스 화면으로.
 */
export default async function MyShopPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/my-shop");
  if (!webRegOpen(new Date(), user.role)) redirect("/pricing");
  return (
    <StudioShell admin={user.role === "manager"} owner={user.uid}>
      <div className="px-5 py-8 md:px-8 lg:h-full lg:overflow-y-auto">
        <MyShop />
      </div>
    </StudioShell>
  );
}
