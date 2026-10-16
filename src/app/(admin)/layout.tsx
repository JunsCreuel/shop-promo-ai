import type { ReactNode } from "react";
import { requireManager } from "@/lib/auth/guards";
import { AdminShell } from "@/components/layout/AdminShell";

/** /admin/** 공통 틀. 매니저만 들어올 수 있다 (원장님은 /dashboard 로). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireManager();
  return <AdminShell user={user}>{children}</AdminShell>;
}
