import type { Metadata } from "next";
import { StudioShell } from "@/components/layout/StudioShell";
import { BlogPhotos } from "@/components/blog-photos/BlogPhotos";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";

export const metadata: Metadata = { title: "블로그 사진" };

/** 블로그 사진 ( /create/blog-photos, 2026-11-20 P-035). 로그인해야 들어온다 (proxy.ts). 유료 요금제 전용 (서버가 다시 확인) */
export default async function BlogPhotosPage() {
  const user = await getSessionUser();
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  return (
    <StudioShell admin={user?.role === "manager"} owner={user?.uid}>
      <BlogPhotos initialCredits={credits} />
    </StudioShell>
  );
}
