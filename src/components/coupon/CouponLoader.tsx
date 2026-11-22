"use client";

import dynamic from "next/dynamic";
import type { CreditStatus } from "@/lib/credits/plans";

/** 캔버스(Konva)는 브라우저에서만 그린다 */
const CouponMaker = dynamic(() => import("./CouponMaker"), { ssr: false });

export default function CouponLoader({ initialCredits }: { initialCredits: CreditStatus | null }) {
  return <CouponMaker initialCredits={initialCredits} />;
}
