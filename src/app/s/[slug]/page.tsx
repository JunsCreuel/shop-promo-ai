import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAppUrl } from "@/lib/env";
import { getPublicPageData } from "@/lib/templates/server";
import { LandingTemplate } from "@/components/templates/LandingTemplate";
import { ShopComingSoon } from "@/components/templates/ShopComingSoon";

/**
 * 손님이 보는 가게 공개 페이지 /s/[slug]
 *
 * - 서버에서 Admin SDK 로 가게 문서와 채택 문구를 읽어 템플릿으로 그린다 (브라우저는 Firestore 를 못 읽음).
 * - 템플릿에는 손님에게 보여도 되는 값만 넘긴다 (src/lib/templates/view.ts) — 메모·주인 정보·결제 정보 없음.
 * - 비공개이거나 구독을 쓸 수 없는 가게는 "준비 중" (검색 제외).
 * - 캐시: 처음 열 때 그려 두고(ISR), 원장님이 저장·공개하면 revalidateShopPages() 가 새로 그린다.
 *   구독이 끝나는 것처럼 저장 없이 바뀌는 상태도 늦어도 5분 안에 반영되게 revalidate 를 둔다.
 */

export const revalidate = 300;

/** 빌드 때 미리 그리지 않고, 처음 요청이 올 때 그려서 캐시한다 (빈 배열 = 모두 요청 때) */
export function generateStaticParams(): Array<{ slug: string }> {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/s/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicPageData(slug);
  if (data.kind !== "ok") {
    return { title: { absolute: "가게 페이지 준비 중" }, robots: { index: false, follow: false } };
  }
  const { view } = data;
  const title = view.shopName || "가게 페이지";
  const description = view.seoDescription || undefined;
  const image = view.hero.photo ?? view.gallery[0] ?? null;
  return {
    metadataBase: new URL(getAppUrl()),
    title: { absolute: title },
    description,
    alternates: { canonical: `/s/${data.slug}` },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      title,
      description,
      url: `/s/${data.slug}`,
      siteName: title,
      images: image ? [{ url: image.url, alt: image.alt }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image.url] : undefined,
    },
  };
}

export default async function PublicShopPage({ params }: PageProps<"/s/[slug]">) {
  const { slug } = await params;
  const data = await getPublicPageData(slug);
  if (data.kind === "notFound") notFound();
  if (data.kind === "unavailable") return <ShopComingSoon />;
  return (
    <main>
      <LandingTemplate view={data.view} fullPage />
    </main>
  );
}
