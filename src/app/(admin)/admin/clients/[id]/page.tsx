import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { ClientForm } from "@/components/admin/ClientForm";
import { ClientActions } from "@/components/admin/ClientActions";
import { clientDesigns, getClient, getPlan, listMessages } from "@/lib/clients/store";
import { monthKey } from "@/lib/clients/plan";
import { ClientInvite } from "@/components/admin/ClientInvite";
import { ClientTalk } from "@/components/admin/ClientTalk";

export const metadata: Metadata = { title: "가게 관리" };
export const dynamic = "force-dynamic";

/** 관리 가게 하나: 기억(정보 · 대표 색 · 느낌 · 메뉴) · 이 가게로 만들기 · 만든 홍보물 */
export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireManager();
  const { id } = await params;
  const client = await getClient(id);
  if (!client) notFound();
  const [designs, messages, plan] = await Promise.all([clientDesigns(id).catch(() => []), listMessages(id).catch(() => []), getPlan(id, monthKey(new Date())).catch(() => null)]);
  const initial = { name: client.name, industry: client.industry, area: client.area, phone: client.phone, address: client.address, menu: client.menu, colors: client.colors, tone: client.tone, note: client.note };
  return (
    <div className="space-y-8">
      <PageHeader title={client.name} />
      <ClientActions id={client.id} name={client.name} />
      <section className="space-y-3">
        <h2 className="text-xl font-bold">사장님 앱</h2>
        <ClientInvite id={client.id} linked={Boolean(client.ownerUid)} code={client.invite} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">이번 달 홍보 달력</h2>
        {plan?.items.length ? (
          <ul className="space-y-2">
            {plan.items.map((it) => (
              <li key={it.id} className="flex flex-wrap items-baseline gap-x-3 rounded-card border border-line-soft px-4 py-3">
                <span className="text-sm text-muted">{it.when} · {it.kind}</span>
                <span className="text-base font-semibold">{it.title}</span>
                <span className={`ml-auto text-sm font-bold ${it.status === "approved" ? "text-brand-700" : "text-muted"}`}>{it.status === "approved" ? "진행 요청" : it.status === "skipped" ? "다음에" : "제안"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-base text-muted">아직 제안이 없어요.</p>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">사장님 대화</h2>
        <ClientTalk id={client.id} initial={messages} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">만든 홍보물 {designs.length ? designs.length : ""}</h2>
        {designs.length ? (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {designs.map((d) => (
              <li key={d.id}>
                <Link href={`/designs/${d.id}`} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {d.thumb ? <img src={d.thumb} alt={d.title} className="aspect-square w-full rounded-print object-cover shadow-object" /> : <div className="aspect-square w-full rounded-print bg-subtle" />}
                  <p className="mt-1 truncate text-sm">{d.title}</p>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-base text-muted">아직 만든 홍보물이 없어요.</p>
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">가게 정보</h2>
        <ClientForm id={client.id} initial={initial} />
      </section>
    </div>
  );
}
