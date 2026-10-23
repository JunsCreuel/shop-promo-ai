"use client";

import dynamic from "next/dynamic";
import type { CreditStatus } from "@/lib/credits/plans";

/** 캔버스(Konva)는 브라우저에서만 그린다 */
const CardNews = dynamic(() => import("./CardNews"), {
  ssr: false,
  loading: () => <p className="py-20 text-center text-muted">불러오는 중…</p>,
});

export default function CardNewsLoader({ initialCredits, initialDesignId }: { initialCredits: CreditStatus | null; initialDesignId: string | null }) {
  return <CardNews initialCredits={initialCredits} initialDesignId={initialDesignId} />;
}
