"use client";

import { useRouter } from "next/navigation";
import { SlugCard } from "@/components/shop/SlugCard";

/**
 * 가게 주소 정하기 (모듈 B 의 SlugCard 를 그대로 쓴다 — 주소 API 는 /api/shop/slug 하나만 둔다).
 * 저장하면 미리보기·공개 화면을 새로 그린다.
 */
export function PublishSlugCard(props: {
  shopId: string;
  slug: string | null;
  shopName: string;
  neighborhood: string;
  published: boolean;
  appUrl: string;
}) {
  const router = useRouter();
  return <SlugCard {...props} onSaved={() => router.refresh()} />;
}
