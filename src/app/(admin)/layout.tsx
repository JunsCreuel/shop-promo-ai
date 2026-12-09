import type { ReactNode } from "react";
import { requireManager } from "@/lib/auth/guards";
import { AdminShell } from "@/components/layout/AdminShell";
import { briefWaiting } from "@/lib/clients/briefStore";

/** /admin/** 공통 틀. 매니저만 들어올 수 있다 (원장님은 /dashboard 로). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireManager();
  // 제작 요청: 대표 확인 대기 + 나에게 온 제작 (못 읽으면 숫자 없이)
  const waiting = await briefWaiting(user.email).catch(() => 0);
  return (
    <AdminShell user={user} counts={{ "/admin/briefs": waiting }}>
      {children}
    </AdminShell>
  );
}
