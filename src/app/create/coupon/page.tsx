import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudioShell } from "@/components/layout/StudioShell";
import CouponLoader from "@/components/coupon/CouponLoader";
import { COUPON_OPEN } from "@/components/auto-banner/productRules";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";

export const metadata: Metadata = { title: "쿠폰" };

/** 쿠폰 ( /create/coupon, 2026-11-22). 로그인해야 들어온다 (proxy.ts). 닫혀 있으면(COUPON_OPEN false) 관리자만 */
export default async function CouponPage() {
  const user = await getSessionUser();
  if (!COUPON_OPEN && user?.role !== "manager") redirect("/create");
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  return (
    <StudioShell admin={user?.role === "manager"}>
      <CouponLoader initialCredits={credits} />
    </StudioShell>
  );
}
