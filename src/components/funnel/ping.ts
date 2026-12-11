"use client";

import type { ClientStep } from "@/lib/admin/funnelSteps";

/**
 * 퍼널 한 단계를 서버에 알린다 (2026-11-17, P-004). 결과를 기다리지 않고, 실패해도 아무 일도 없다.
 * 자동화 도구(시험 스크립트·크롤러, navigator.webdriver)는 세지 않는다.
 */
export function pingFunnel(step: ClientStep): void {
  try {
    if (typeof navigator === "undefined" || navigator.webdriver) return;
    void fetch("/api/funnel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step }),
      keepalive: true,
    }).catch(() => null);
  } catch {
    // 통계용이라 무시
  }
}
