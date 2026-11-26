import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudioShell } from "@/components/layout/StudioShell";
import PhotoPoster from "@/components/photo-poster/PhotoPosterLoader";
import { PHOTO_POSTER_OPEN } from "@/components/auto-banner/productRules";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { getProfile } from "@/lib/profile/store";

export const metadata: Metadata = { title: "사진 포스터" };

/** 사진 포스터 ( /create/photo-poster, 2026-11-21). 닫혀 있는 동안(PHOTO_POSTER_OPEN false)은 관리자만, 주소로만 들어온다 */
export default async function PhotoPosterPage() {
  const user = await getSessionUser();
  if (!PHOTO_POSTER_OPEN && user?.role !== "manager") redirect("/create");
  const [credits, shop] = user ? await Promise.all([getCreditStatus(user).catch(() => null), getProfile(user.uid).catch(() => null)]) : [null, null];
  return (
    <StudioShell admin={user?.role === "manager"} owner={user?.uid}>
      <PhotoPoster initialCredits={credits} initialShop={shop ?? undefined} />
    </StudioShell>
  );
}
