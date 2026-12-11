import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { LOGIN_PATH } from "@/lib/auth/constants";
import { getDesign } from "@/lib/designs/designs";

export const metadata: Metadata = { title: "디자인 수정" };

/**
 * 수정 입구 ( /designs/{id}/edit?slot=… ): 고치는 곳으로 보낸다.
 * 카드뉴스 · 블로그 글은 그 만들기 화면, 새 홍보물은 디자인 화면의 문구 수정 · 디테일 수정, 예전 디자인은 디자인 화면(보기 · 다운로드).
 */
export default async function DesignEditPage({
  params,
  searchParams,
}: PageProps<"/designs/[id]/edit">) {
  const { id } = await params;
  const { slot } = await searchParams;
  const user = await getSessionUser();
  if (!user)
    redirect(`${LOGIN_PATH}?next=${encodeURIComponent(`/designs/${id.slice(0, 40)}/edit`)}`);
  const d = await getDesign(user, id).catch(() => null);
  if (!d) notFound();
  if (d.mode === "cards") redirect(`/create/cards?d=${d.id}`);
  if (d.mode === "blog") redirect(`/create/blog?d=${d.id}`);
  redirect(
    `/designs/${d.id}${d.mode === "full" && typeof slot === "string" ? `?slot=${encodeURIComponent(slot)}` : ""}`,
  );
}
