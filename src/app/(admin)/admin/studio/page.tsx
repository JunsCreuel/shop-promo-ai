import type { Metadata } from "next";
import { StudioConnect } from "@/components/admin/StudioConnect";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireManager } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "PROMO 스튜디오 연결" };
export const dynamic = "force-dynamic";

const KEY = /^[A-Za-z0-9_-]{43}$/;

/** PROMO 스튜디오(컴퓨터 프로그램)에서 "로그인"을 누르면 열리는 화면 */
export default async function StudioPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireManager();
  const q = await searchParams;
  const port = Number(q.port);
  const ok = Number.isInteger(port) && port >= 1024 && port <= 65535 && typeof q.state === "string" && KEY.test(q.state) && typeof q.challenge === "string" && KEY.test(q.challenge);
  return (
    <div className="space-y-6">
      <PageHeader title="PROMO 스튜디오 연결" />
      {ok ? <StudioConnect port={port} state={String(q.state)} challenge={String(q.challenge)} who={me.email || me.name} /> : <Notice tone="danger">PROMO 스튜디오에서 로그인을 다시 눌러 주세요.</Notice>}
    </div>
  );
}
