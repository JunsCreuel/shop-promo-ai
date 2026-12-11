"use client";

import dynamic from "next/dynamic";
import type { CreditStatus } from "@/lib/credits/plans";
import type { ShopProfile } from "@/lib/profile/types";

/** 캔버스(Konva)는 브라우저에서만 그린다 */
const CouponMaker = dynamic(() => import("./CouponMaker"), { ssr: false });

export default function CouponLoader({
  initialCredits,
  initialShop,
}: {
  initialCredits: CreditStatus | null;
  initialShop?: ShopProfile;
}) {
  return <CouponMaker initialCredits={initialCredits} initialShop={initialShop} />;
}
