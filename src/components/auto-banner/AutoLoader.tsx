"use client";

import type { MenuItem } from "@/lib/clients/clients";
import dynamic from "next/dynamic";
import type { CreditStatus } from "@/lib/credits/plans";
import type { ShopProfile } from "@/lib/profile/types";
import type { ShopTaste } from "@/lib/taste/tastes";
import type { FirstOffer } from "./agent/firstOffer";

/** 캔버스(Konva)는 브라우저에서만 그린다 */
const AutoCreate = dynamic(() => import("./AutoCreate"), {
  ssr: false,
  loading: () => (
    <p className="py-20 text-center text-muted">홍보물 만들기 화면을 불러오는 중이에요…</p>
  ),
});

export default function AutoLoader({
  initialName,
  initialIndustry,
  personal,
  initialCredits,
  initialDesignId,
  initialShop,
  initialTaste,
  initialOffer,
  owner,
  resumeDraft,
  initialWish,
  clientMenu,
  forClient,
  shopFiles,
}: {
  shopFiles?: { logos: string[]; photos: string[] };
  initialWish?: string;
  clientMenu?: readonly MenuItem[];
  forClient?: boolean;
  initialName?: string;
  initialIndustry?: string;
  personal?: boolean;
  initialCredits?: CreditStatus | null;
  initialDesignId?: string | null;
  initialShop?: ShopProfile;
  initialTaste?: ShopTaste;
  initialOffer?: FirstOffer | null;
  owner?: string;
  resumeDraft?: boolean;
}) {
  return (
    <AutoCreate
      initialName={initialName}
      initialIndustry={initialIndustry}
      personal={personal}
      initialCredits={initialCredits}
      initialDesignId={initialDesignId}
      initialShop={initialShop}
      initialTaste={initialTaste}
      initialOffer={initialOffer}
      owner={owner}
      resumeDraft={resumeDraft}
      initialWish={initialWish}
      clientMenu={clientMenu}
      forClient={forClient}
      shopFiles={shopFiles}
    />
  );
}
