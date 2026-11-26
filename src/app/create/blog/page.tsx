import type { Metadata } from "next";
import { StudioShell } from "@/components/layout/StudioShell";
import BlogWriter from "@/components/blog/BlogWriter";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";

export const metadata: Metadata = { title: "블로그 글" };

/** 블로그 글 자동 작성 ( /create/blog ). 로그인해야 들어온다 (proxy.ts). 프로 전용 (서버가 다시 확인) */
export default async function BlogPage({ searchParams }: PageProps<"/create/blog">) {
  const { d } = await searchParams;
  const user = await getSessionUser();
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  return (
    <StudioShell admin={user?.role === "manager"} owner={user?.uid}>
      <BlogWriter initialCredits={credits} initialDesignId={typeof d === "string" ? d.slice(0, 40) : null} />
    </StudioShell>
  );
}
