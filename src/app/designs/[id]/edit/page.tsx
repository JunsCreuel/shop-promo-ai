import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StudioShell } from "@/components/layout/StudioShell";
import { EditMenu } from "@/components/design/EditMenu";
import { getSessionUser } from "@/lib/auth/session";
import { LOGIN_PATH } from "@/lib/auth/constants";
import { getCreditStatus } from "@/lib/credits/credits";
import { watermarkOn } from "@/lib/credits/plans";
import { getDesign, splitSlotsOf } from "@/lib/designs/designs";

export const metadata: Metadata = { title: "디자인 수정" };

/** 무엇을 고칠까요? W4 ( /designs/{id}/edit?slot=… ) — P-016 구조 4. 고르면 그 도구만 열린 수정 화면(W5) 또는 글 고치기 */
export default async function DesignEditPage({ params, searchParams }: PageProps<"/designs/[id]/edit">) {
  const { id } = await params;
  const { slot } = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect(`${LOGIN_PATH}?next=${encodeURIComponent(`/designs/${id.slice(0, 40)}/edit`)}`);
  const d = await getDesign(user, id).catch(() => null);
  if (!d) notFound();
  if (d.mode === "cards") redirect(`/create/cards?d=${d.id}`);
  if (d.mode === "blog") redirect(`/create/blog?d=${d.id}`);
  const credits = await getCreditStatus(user).catch(() => null);
  const unlimited = Boolean(credits?.unlimited);
  const full = d.mode === "full" ? ((d.meta as { full?: { edits?: unknown; edited?: unknown } } | undefined)?.full ?? {}) : null;
  const pages = d.pages?.length ? d.pages : [{ background: d.background, layers: d.layers }];
  const own = (src: unknown) => (typeof src === "string" && src.startsWith(`/api/designs/${d.id}/asset/`) ? src : null);
  // 고친 모습이 있으면 그 그림 (P-016 구조 4)
  const edited = full && Array.isArray(full.edited) ? full.edited : [];
  const images = pages.map((p, i) => own(edited[i]) ?? own((p.layers[0] as { src?: unknown } | undefined)?.src));
  const edits = full && Array.isArray(full.edits) ? full.edits.map((e) => (typeof e === "string" ? e : null)) : [];
  const want = Number(typeof slot === "string" ? slot : NaN);
  return (
    <StudioShell admin={user.role === "manager"} owner={user.uid}>
      <EditMenu
        id={d.id}
        title={d.title}
        thumb={d.thumb ?? null}
        full={full ? { images, edits, paid: splitSlotsOf(d), slot: Number.isInteger(want) && images[want] ? want : Math.max(0, images.findIndex(Boolean)) } : null}
        unlimited={unlimited}
        trial={Boolean(credits && !unlimited && watermarkOn(credits.plan))}
      />
    </StudioShell>
  );
}
