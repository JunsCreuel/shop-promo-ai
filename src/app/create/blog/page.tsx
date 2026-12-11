import type { Metadata } from "next";
import { StudioShell } from "@/components/layout/StudioShell";
import BlogStudio from "@/components/blog/BlogStudio";
import BlogWriter from "@/components/blog/BlogWriter";
import type { Post } from "@/components/blog/blogPost";
import { openedOf } from "@/components/studio/made";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { getDesign } from "@/lib/designs/designs";

export const metadata: Metadata = { title: "블로그 글" };

/**
 * 블로그 글 ( /create/blog ). 로그인해야 들어온다 (proxy.ts).
 * 관리자 = 대화로 글과 사진을 같이 만드는 화면(BlogStudio, 2026-12-04). 그 밖 · 저장한 글 열기(?d=) = 예전 화면 (프로 전용, 서버가 다시 확인).
 */
export default async function BlogPage({ searchParams }: PageProps<"/create/blog">) {
  const { d, q } = await searchParams;
  const user = await getSessionUser();
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  const saved =
    user && typeof d === "string" ? await getDesign(user, d.slice(0, 40)).catch(() => null) : null;
  const opened = openedOf<Post | null>(saved);
  return (
    <StudioShell admin={user?.role === "manager"} owner={user?.uid}>
      {user?.role === "manager" && (opened || !saved) ? (
        <BlogStudio
          key={opened?.id}
          owner={user.uid}
          opened={opened}
          initialTopic={typeof q === "string" ? q.slice(0, 300) : ""}
        />
      ) : (
        <BlogWriter
          initialCredits={credits}
          initialDesignId={typeof d === "string" ? d.slice(0, 40) : null}
        />
      )}
    </StudioShell>
  );
}
