"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, type ButtonVariant } from "@/components/ui/Button";

/**
 * 매니저가 가게를 "대신 수정하기"로 들어가는 버튼 (관리자 화면에서 씀).
 * 누르면 acting_shop 쿠키를 만들고 그 가게의 대시보드(/dashboard)로 간다.
 * 대신 수정은 프리미엄 가게만 된다 (서버가 확인). 다른 요금제면 서버의 안내 문장을 보여 준다.
 */
export function ActAsShopButton({
  shopId,
  label = "대신 수정하기",
  to = "/dashboard",
  variant = "primary",
}: {
  shopId: string;
  label?: string;
  /** 들어간 뒤 열 화면. 예: "/dashboard/shop" */
  to?: string;
  variant?: ButtonVariant;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function actAs() {
    setPending(true);
    const res = await fetch("/api/auth/acting-shop", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId }),
    });
    if (res.ok) {
      router.push(to);
      router.refresh();
    } else {
      setPending(false);
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      alert(body?.message ?? "가게로 들어가지 못했어요. 다시 시도해 주세요.");
    }
  }

  return (
    <Button variant={variant} onClick={actAs} loading={pending}>
      {label}
    </Button>
  );
}

/** 대신 보기를 끝내고 관리자 화면으로 돌아가는 버튼 */
export function ExitActingButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function exit() {
    setPending(true);
    await fetch("/api/auth/acting-shop", { method: "DELETE" }).catch(() => null);
    router.push("/admin");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={exit}
      disabled={pending}
      className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/25"
    >
      관리자 화면으로
    </button>
  );
}
