"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ui/Icon";

/** 로그아웃: 서버 세션 쿠키를 지우고 첫 화면(검색창 메인)으로 */
export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    await fetch("/api/auth/session", { method: "DELETE" }).catch(() => null);
    router.replace("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={pending}
      className={cn("inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-subtle hover:text-ink", className)}
    >
      <Icon name="logout" className="h-4 w-4" />
      로그아웃
    </button>
  );
}
