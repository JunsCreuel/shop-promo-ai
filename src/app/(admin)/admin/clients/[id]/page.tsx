import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { ClientForm } from "@/components/admin/ClientForm";
import { ClientActions } from "@/components/admin/ClientActions";
import {
  clientDesigns,
  getClient,
  getPlan,
  getWork,
  listMessages,
  listProofs,
  markSeen,
} from "@/lib/clients/store";
import { cleanWork } from "@/lib/clients/workLog";
import { ClientWork } from "@/components/admin/ClientWork";
import { ClientProofs } from "@/components/admin/ClientProofs";
import { deviceCount } from "@/lib/app/device";
import { monthKey } from "@/lib/clients/plan";
import { ClientInvite } from "@/components/admin/ClientInvite";
import { ClientTalk } from "@/components/admin/ClientTalk";
import { ClientAssets } from "@/components/admin/ClientAssets";
import { listAssets } from "@/lib/clients/assets";
import { listBriefs } from "@/lib/clients/briefStore";

export const metadata: Metadata = { title: "가게 관리" };
export const dynamic = "force-dynamic";

/** 관리 가게 하나: 기억(정보 · 대표 색 · 느낌 · 메뉴) · 이 가게로 만들기 · 만든 홍보물 */
export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireManager();
  const { id } = await params;
  const client = await getClient(id);
  if (!client) notFound();
  await markSeen(id).catch(() => null);
  const month = monthKey(new Date());
  const [designs, messages, plan, proofs, devices, work, assets, briefs] = await Promise.all([
    clientDesigns(id).catch(() => []),
    listMessages(id).catch(() => []),
    getPlan(id, month).catch(() => null),
    listProofs(id).catch(() => []),
    deviceCount(id).catch(() => 0),
    getWork(id, month).catch(() => cleanWork(month, null)),
    listAssets(id).catch(() => []),
    listBriefs(id).catch(() => []),
  ]);
  // 담당자가 만들고 있는 제작 요청 (오래된 것이 앞)
  const jobs = briefs
    .filter((b) => b.status === "assigned")
    .reverse()
    .map((b) => ({
      id: b.id,
      title: b.summary ? `${b.summary.kind} · ${b.summary.title}` : "제작 요청",
    }));
  const initial = {
    name: client.name,
    industry: client.industry,
    area: client.area,
    phone: client.phone,
    address: client.address,
    menu: client.menu,
    colors: client.colors,
    tone: client.tone,
    note: client.note,
  };
  return (
    <div className="space-y-8">
      <PageHeader title={client.name} />
      <ClientActions id={client.id} name={client.name} />
      <section className="space-y-3">
        <h2 className="text-xl font-bold">로고 · 가게 사진</h2>
        <ClientAssets id={client.id} initial={assets} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">사장님 앱</h2>
        <ClientInvite
          id={client.id}
          code={client.invite}
          reuse={client.inviteReuse}
          devices={devices}
        />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">이번 달 일한 시간</h2>
        <ClientWork id={client.id} initial={work} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">이번 달 홍보 달력</h2>
        {plan?.items.length ? (
          <ul className="space-y-2">
            {plan.items.map((it) => (
              <li
                key={it.id}
                className="flex flex-wrap items-baseline gap-x-3 rounded-card border border-line-soft px-4 py-3"
              >
                <span className="text-sm text-muted">
                  {it.when} · {it.kind}
                </span>
                <span className="text-base font-semibold">{it.title}</span>
                <span
                  className={`ml-auto text-sm font-bold ${it.status === "approved" ? "text-brand-700" : "text-muted"}`}
                >
                  {it.status === "approved"
                    ? "진행 요청"
                    : it.status === "skipped"
                      ? "다음에"
                      : "제안"}
                </span>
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
      <ClientProofs id={client.id} designs={designs} initial={proofs} jobs={jobs} />
      <section className="space-y-3">
        <h2 className="text-xl font-bold">가게 정보</h2>
        <ClientForm id={client.id} initial={initial} />
      </section>
    </div>
  );
}
