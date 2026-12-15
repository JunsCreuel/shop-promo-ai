import type { ReactNode } from "react";
import { requireManager } from "@/lib/auth/guards";
import { AdminShell } from "@/components/layout/AdminShell";
import { appRequestsNew, briefWaiting } from "@/lib/clients/briefStore";
import { clientsWaiting } from "@/lib/clients/store";
import { leadsNew } from "@/lib/leads/store";

/** /admin/** 공통 틀. 매니저만 들어올 수 있다 (그 밖의 계정은 /create 로). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireManager();
  // 앱 요청: 마지막으로 연 뒤에 온 부탁
  // 제작 요청: 대표 확인 대기 + 나에게 온 제작 (못 읽으면 숫자 없이)
  // 가게 관리: 담당자가 아직 보지 않은 사장님 말이 있는 가게
  // 상담 신청: 아직 연락하지 않은 신청
  const [asked, waiting, talks, leads] = await Promise.all([appRequestsNew(user.uid).catch(() => 0), briefWaiting(user.email).catch(() => 0), clientsWaiting().catch(() => 0), leadsNew().catch(() => 0)]);
  return (
    <AdminShell user={user} counts={{ "/admin/app-requests": asked, "/admin/briefs": waiting, "/admin/clients": talks, "/admin/leads": leads }}>
      {children}
    </AdminShell>
  );
}
