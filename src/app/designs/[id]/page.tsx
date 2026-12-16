import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { inStudio } from "@/lib/site/inStudio";
import { StudioShell } from "@/components/layout/StudioShell";
import { DesignScreen } from "@/components/design/DesignScreen";
import type { Page, SavedDesign } from "@/components/auto-banner/designsClient";
import type { Layer } from "@/components/banner-editor/templates";
import { getSessionUser } from "@/lib/auth/session";
import { LOGIN_PATH } from "@/lib/auth/constants";
import { getCreditStatus } from "@/lib/credits/credits";
import { screenOnly, watermarkOn } from "@/lib/credits/plans";
import { getDesign, hqUsesOf } from "@/lib/designs/designs";
import { hqFreeLeft } from "@/lib/designs/hqUses";

export const metadata: Metadata = { title: "디자인" };

/**
 * 디자인 화면 ( /designs/{id} ) — P-016 구조 3 (2026-11-28 대표 승인 "추천대로"): 내 디자인에서 열면 종류와 상관없이 늘 이 화면.
 * 새 홍보물(full) = 시안 줄 · 다운로드 · 글 고치기 · 수정하기 (결과 화면과 같은 FullResults), 그 밖 = 저장된 그림 한 장 · 다운로드 · 수정하기.
 * 카드뉴스·블로그 글(손님에게 닫힌 상품)은 예전 화면 그대로.
 */
export default async function DesignPage({ params, searchParams }: PageProps<"/designs/[id]">) {
  const { id } = await params;
  const { fix } = await searchParams;
  const fixSlot = Number(typeof fix === "string" ? fix : NaN);
  // 예전 "글 고치기" 주소 ?fix=칸 → 그 시안 수정 모드의 글자 수정 (P-025 2026-11-29 팀장: "이 글로 다시 만들기" 칸은 없앰)
  if (Number.isInteger(fixSlot) && fixSlot >= 0 && fixSlot <= 9) redirect(`/designs/${encodeURIComponent(id.slice(0, 40))}/edit?slot=${fixSlot}&tool=text`);
  const user = await getSessionUser();
  if (!user) redirect(`${LOGIN_PATH}?next=${encodeURIComponent(`/designs/${id.slice(0, 40)}`)}`);
  const d = await getDesign(user, id).catch(() => null);
  if (!d) notFound();
  if (d.mode === "cards") redirect(`/create/cards?d=${d.id}`);
  if (d.mode === "blog") redirect(`/create/blog?d=${d.id}`);
  const credits = await getCreditStatus(user).catch(() => null);
  const unlimited = Boolean(credits?.unlimited);
  const design: SavedDesign = {
    id: d.id,
    title: d.title,
    sizeId: d.sizeId,
    style: d.style,
    mode: d.mode,
    background: d.background,
    layers: d.layers as unknown as Layer[],
    pages: (d.pages as unknown as Page[] | undefined) ?? null,
    meta: d.meta ?? null,
    hqFreeLeft: hqFreeLeft(hqUsesOf(d)),
  };
  return (
    <StudioShell bare={await inStudio()} admin={user.role === "manager"} owner={user.uid}>
      <DesignScreen
        design={design}
        unlimited={unlimited}
        watermark={Boolean(credits && !unlimited && watermarkOn(credits.plan))}
        screenOnly={Boolean(credits && !unlimited && screenOnly(credits.plan))}
      />
    </StudioShell>
  );
}
