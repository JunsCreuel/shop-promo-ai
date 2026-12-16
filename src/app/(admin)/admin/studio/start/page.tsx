import type { Metadata } from "next";
import { StudioStart } from "@/components/admin/StudioStart";
import { requireManager } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "PROMO 스튜디오" };
export const dynamic = "force-dynamic";

/** PROMO 스튜디오가 홍보 건에서 만들기 화면을 열 때 거치는 자리 ( /admin/studio/start ) */
export default async function StudioStartPage() {
  await requireManager();
  return <StudioStart />;
}
