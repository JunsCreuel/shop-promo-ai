import type { Metadata } from "next";
import Link from "next/link";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui";
import { listClients } from "@/lib/clients/store";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";

export const metadata: Metadata = { title: "가게 관리" };
export const dynamic = "force-dynamic";

const industryLabel = (id: string) => INDUSTRY_TILES.find((t) => t.id === id)?.label ?? "";

/** 관리 서비스 가게 목록 */
export default async function ClientsPage() {
  await requireManager();
  const rows = await listClients().catch(() => null);
  return (
    <div className="space-y-6">
      <PageHeader title="가게 관리" />
      <ButtonLink href="/admin/clients/new">가게 추가</ButtonLink>
      {!rows ? (
        <p className="text-sm text-danger">목록을 불러오지 못했어요.</p>
      ) : !rows.length ? (
        <p className="text-base text-muted">아직 등록한 가게가 없어요.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/clients/${c.id}`} className="block rounded-card border border-line-soft p-4 hover:border-ink">
                <p className="text-lg font-bold">{c.name}</p>
                <p className="mt-1 text-sm text-muted">{[industryLabel(c.industry), c.area].filter(Boolean).join(" · ")}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
