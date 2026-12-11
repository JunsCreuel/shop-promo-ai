import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { appClient } from "@/lib/app/whose";
import { APP_FROM, APP_NAME, appOpen } from "@/lib/clients/app";
import { getPlan, listMessages, listProofs } from "@/lib/clients/store";
import { monthKey } from "@/lib/clients/plan";
import { OwnerApp } from "@/components/app/OwnerApp";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";
import { koDate } from "@/app/(legal)/_components/Legal";

export const metadata: Metadata = { title: APP_NAME };
export const dynamic = "force-dynamic";

const Plain = ({ text }: { text: string }) => (
  <div className="mx-auto flex min-h-dvh max-w-[560px] flex-col justify-center px-6 text-center">
    <h1 className="text-xl font-bold">{APP_NAME}</h1>
    <p className="mt-3 text-base text-body">{text}</p>
  </div>
);

/** 사장님 앱 ( /app ). 초대 링크로 가게에 이어진 계정만, 관리자는 고른 관리 가게로 미리 보기 */
export default async function OwnerAppPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/app");
  if (!appOpen(new Date(), user.role)) return <Plain text={`${koDate(APP_FROM)}부터 열려요.`} />;
  const client = await appClient(user);
  if (!client) return <Plain text="받으신 초대 링크로 들어와 주세요." />;
  const [messages, plan, proofs] = await Promise.all([
    listMessages(client.id).catch(() => []),
    getPlan(client.id, monthKey(new Date())).catch(() => null),
    listProofs(client.id).catch(() => []),
  ]);
  const industry = INDUSTRY_TILES.filter((t) => t.id === client.industry)
    .map((t) => t.label)
    .join(" / ");
  const lines = (
    [
      ["가게 이름", client.name],
      ["업종", industry],
      ["지역", client.area],
      ["전화", client.phone],
      ["주소", client.address],
      ["메뉴 · 가격", client.menu],
    ] as Array<[string, string]>
  ).filter(([, v]) => v);
  return (
    <OwnerApp
      shop={{ name: client.name, lines }}
      initial={messages}
      initialPlan={plan}
      initialProofs={proofs}
    />
  );
}
