"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ui/Icon";
import { clearOrderDraft } from "@/components/auto-banner/formDraft";
import { forgetKept } from "@/components/studio/made";

/** 로그아웃: 서버 세션 쿠키를 지우고 첫 화면(검색창 메인)으로 */
export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    // 이어서 만들기 초안(이 기기 보관함, P-013 ②)은 로그아웃하면 지운다 — 같이 쓰는 PC 에 남지 않게
    clearOrderDraft();
    await forgetKept();
    await fetch("/api/auth/session", { method: "DELETE" }).catch(() => null);
    router.replace("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={pending}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-subtle hover:text-ink",
        className,
      )}
    >
      <Icon name="logout" className="h-4 w-4" />
      로그아웃
    </button>
  );
}
